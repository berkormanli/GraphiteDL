//! Layered (Sugiyama-style) graph layout compiled to WebAssembly.
//!
//! Used by `@graphitedl/layout` when `engine: 'wasm'` is requested for large, flat graphs.
//! The algorithm runs in roughly O((V + E) * sweeps) and produces the same JSON shape as
//! ELK (`children` with x/y, `edges` with `sections`), so all Graphite renderers work
//! with its output unchanged.
//!
//! Steps:
//! 1. cycle removal (DFS, back edges reversed),
//! 2. layer assignment (longest path),
//! 3. long edges split with dummy nodes,
//! 4. crossing reduction (barycenter sweeps),
//! 5. coordinate assignment (layers stacked along the main axis, nodes centred),
//! 6. edge routing through dummy nodes.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use wasm_bindgen::prelude::*;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Node {
    pub id: String,
    pub width: f64,
    pub height: f64,
    #[serde(default)]
    pub x: f64,
    #[serde(default)]
    pub y: f64,
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub start_point: Point,
    pub end_point: Point,
    pub bend_points: Vec<Point>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Edge {
    pub id: String,
    pub sources: Vec<String>,
    pub targets: Vec<String>,
    #[serde(default)]
    pub sections: Vec<Section>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Graph {
    pub id: String,
    #[serde(default)]
    pub width: f64,
    #[serde(default)]
    pub height: f64,
    pub children: Vec<Node>,
    pub edges: Vec<Edge>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct LayoutOptions {
    /// "DOWN" (default), "UP", "RIGHT" or "LEFT"
    #[serde(default = "default_direction")]
    pub direction: String,
    /// Gap between nodes in the same layer
    #[serde(default = "default_node_spacing")]
    pub node_spacing: f64,
    /// Gap between layers
    #[serde(default = "default_layer_spacing")]
    pub layer_spacing: f64,
    /// Number of barycenter sweeps used for crossing reduction
    #[serde(default = "default_sweeps")]
    pub sweeps: usize,
    /// Outer padding
    #[serde(default = "default_padding")]
    pub padding: f64,
}

fn default_direction() -> String { "DOWN".into() }
fn default_node_spacing() -> f64 { 40.0 }
fn default_layer_spacing() -> f64 { 60.0 }
fn default_sweeps() -> usize { 8 }
fn default_padding() -> f64 { 12.0 }

impl Default for LayoutOptions {
    fn default() -> Self {
        LayoutOptions {
            direction: default_direction(),
            node_spacing: default_node_spacing(),
            layer_spacing: default_layer_spacing(),
            sweeps: default_sweeps(),
            padding: default_padding(),
        }
    }
}

/// A node in the layered graph: a real node or a dummy on a long edge.
struct LNode {
    real: Option<usize>,
    /// size along the cross axis (width for DOWN) and main axis (height for DOWN)
    cross: f64,
    main: f64,
    layer: usize,
    pos: f64,
}

/// Lay out a graph. Pure Rust so it can be unit tested natively.
pub fn layout(mut graph: Graph, options: &LayoutOptions) -> Graph {
    let n = graph.children.len();
    if n == 0 {
        graph.width = 0.0;
        graph.height = 0.0;
        return graph;
    }
    let horizontal = matches!(options.direction.as_str(), "RIGHT" | "LEFT");
    let reversed = matches!(options.direction.as_str(), "UP" | "LEFT");

    let index: HashMap<String, usize> = graph.children.iter().enumerate().map(|(i, c)| (c.id.clone(), i)).collect();

    // Edges between known nodes (self loops are routed separately)
    let mut links: Vec<(usize, usize, usize)> = Vec::new(); // (edge index, from, to)
    for (ei, e) in graph.edges.iter().enumerate() {
        if let (Some(s), Some(t)) = (e.sources.first(), e.targets.first()) {
            if let (Some(&a), Some(&b)) = (index.get(s), index.get(t)) {
                links.push((ei, a, b));
            }
        }
    }

    // 1. Cycle removal: DFS marks back edges, which are laid out reversed
    let mut adjacency: Vec<Vec<(usize, usize)>> = vec![Vec::new(); n]; // (link idx, target)
    for (li, &(_, a, b)) in links.iter().enumerate() {
        if a != b {
            adjacency[a].push((li, b));
        }
    }
    let mut reversed_link = vec![false; links.len()];
    let mut state = vec![0u8; n]; // 0 = new, 1 = on stack, 2 = done
    for root in 0..n {
        if state[root] != 0 {
            continue;
        }
        // Iterative DFS
        let mut stack: Vec<(usize, usize)> = vec![(root, 0)];
        state[root] = 1;
        while let Some(&mut (v, ref mut i)) = stack.last_mut() {
            if *i < adjacency[v].len() {
                let (li, w) = adjacency[v][*i];
                *i += 1;
                match state[w] {
                    0 => { state[w] = 1; stack.push((w, 0)); }
                    1 => reversed_link[li] = true,
                    _ => {}
                }
            } else {
                state[v] = 2;
                stack.pop();
            }
        }
    }
    // (edge index, from, to, reversed)
    let dag: Vec<(usize, usize, usize, bool)> = links.iter().enumerate()
        .filter(|(_, &(_, a, b))| a != b)
        .map(|(li, &(ei, a, b))| if reversed_link[li] { (ei, b, a, true) } else { (ei, a, b, false) })
        .collect();

    // 2. Layer assignment by longest path from sources (Kahn order)
    let mut indegree = vec![0usize; n];
    let mut out: Vec<Vec<usize>> = vec![Vec::new(); n];
    for &(_, a, b, _) in &dag {
        indegree[b] += 1;
        out[a].push(b);
    }
    let mut layer = vec![0usize; n];
    let mut queue: Vec<usize> = (0..n).filter(|&v| indegree[v] == 0).collect();
    let mut head = 0;
    while head < queue.len() {
        let v = queue[head];
        head += 1;
        for &w in &out[v] {
            layer[w] = layer[w].max(layer[v] + 1);
            indegree[w] -= 1;
            if indegree[w] == 0 {
                queue.push(w);
            }
        }
    }

    // 3. Build the layered graph with dummy nodes on long edges
    let size = |c: &Node| if horizontal { (c.height, c.width) } else { (c.width, c.height) };
    let mut lnodes: Vec<LNode> = graph.children.iter().enumerate().map(|(i, c)| {
        let (cross, main) = size(c);
        LNode { real: Some(i), cross, main, layer: layer[i], pos: 0.0 }
    }).collect();
    let mut chains: Vec<(usize, Vec<usize>, bool)> = Vec::new(); // (edge index, [lnode ids], reversed)
    let mut down: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut up: Vec<Vec<usize>> = vec![Vec::new(); n];
    for &(ei, a, b, rev) in &dag {
        let mut chain = vec![a];
        let mut prev = a;
        for l in (layer[a] + 1)..layer[b] {
            let id = lnodes.len();
            lnodes.push(LNode { real: None, cross: 0.0, main: 0.0, layer: l, pos: 0.0 });
            down.push(Vec::new());
            up.push(Vec::new());
            down[prev].push(id);
            up[id].push(prev);
            chain.push(id);
            prev = id;
        }
        down[prev].push(b);
        up[b].push(prev);
        chain.push(b);
        chains.push((ei, chain, rev));
    }

    let layer_count = lnodes.iter().map(|l| l.layer).max().unwrap_or(0) + 1;
    let mut layers: Vec<Vec<usize>> = vec![Vec::new(); layer_count];
    for (id, ln) in lnodes.iter().enumerate() {
        layers[ln.layer].push(id);
    }

    // 4. Crossing reduction: alternate downward / upward barycenter sweeps
    let mut order = vec![0f64; lnodes.len()];
    for l in &layers {
        for (i, &id) in l.iter().enumerate() {
            order[id] = i as f64;
        }
    }
    for sweep in 0..options.sweeps {
        let downward = sweep % 2 == 0;
        let range: Vec<usize> = if downward { (1..layer_count).collect() } else { (0..layer_count.saturating_sub(1)).rev().collect() };
        for li in range {
            let neighbours = if downward { &up } else { &down };
            let mut keyed: Vec<(f64, usize)> = layers[li].iter().map(|&id| {
                let ns = &neighbours[id];
                let key = if ns.is_empty() { order[id] } else { ns.iter().map(|&m| order[m]).sum::<f64>() / ns.len() as f64 };
                (key, id)
            }).collect();
            keyed.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal).then(order[a.1].partial_cmp(&order[b.1]).unwrap_or(std::cmp::Ordering::Equal)));
            layers[li] = keyed.into_iter().map(|(_, id)| id).collect();
            for (i, &id) in layers[li].iter().enumerate() {
                order[id] = i as f64;
            }
        }
    }

    // 5. Coordinates: pack each layer, then centre layers against the widest one
    let dummy_gap = options.node_spacing / 2.0;
    let layer_extent: Vec<f64> = layers.iter().map(|l| {
        let total: f64 = l.iter().map(|&id| lnodes[id].cross).sum();
        let gaps: f64 = l.iter().map(|&id| if lnodes[id].real.is_some() { options.node_spacing } else { dummy_gap }).sum::<f64>();
        total + (gaps - if l.is_empty() { 0.0 } else { options.node_spacing }).max(0.0)
    }).collect();
    let widest = layer_extent.iter().cloned().fold(0.0, f64::max);
    for (li, l) in layers.iter().enumerate() {
        let mut cursor = (widest - layer_extent[li]) / 2.0;
        for &id in l {
            lnodes[id].pos = cursor + lnodes[id].cross / 2.0; // centre
            cursor += lnodes[id].cross + if lnodes[id].real.is_some() { options.node_spacing } else { dummy_gap };
        }
    }
    let layer_main: Vec<f64> = layers.iter().map(|l| l.iter().map(|&id| lnodes[id].main).fold(0.0, f64::max)).collect();
    let mut layer_offset = vec![0f64; layer_count];
    let mut acc = 0.0;
    for li in 0..layer_count {
        layer_offset[li] = acc;
        acc += layer_main[li] + options.layer_spacing;
    }
    let total_main = (acc - options.layer_spacing).max(0.0);

    // Map (cross, main) to (x, y), applying direction
    let to_xy = |cross: f64, main: f64| -> Point {
        let main = if reversed { total_main - main } else { main };
        if horizontal { Point { x: main + options.padding, y: cross + options.padding } } else { Point { x: cross + options.padding, y: main + options.padding } }
    };

    for (id, ln) in lnodes.iter().enumerate() {
        let _ = id;
        if let Some(real) = ln.real {
            let centre_main = layer_offset[ln.layer] + layer_main[ln.layer] / 2.0;
            let c = to_xy(ln.pos, centre_main);
            let child = &mut graph.children[real];
            child.x = c.x - child.width / 2.0;
            child.y = c.y - child.height / 2.0;
        }
    }

    // 6. Edge routing through dummies; ports on the facing sides of the nodes
    let lnode_point = |id: usize, exit: bool| -> Point {
        let ln = &lnodes[id];
        let half = ln.main / 2.0;
        let centre = layer_offset[ln.layer] + layer_main[ln.layer] / 2.0;
        let main = if exit { centre + half } else { centre - half };
        to_xy(ln.pos, main)
    };
    for e in graph.edges.iter_mut() {
        e.sections.clear();
    }
    for (ei, chain, was_reversed) in &chains {
        let was_reversed = *was_reversed;
        let mut points: Vec<Point> = Vec::with_capacity(chain.len() + 1);
        points.push(lnode_point(chain[0], true));
        for &mid in &chain[1..chain.len() - 1] {
            points.push(lnode_point(mid, false));
        }
        points.push(lnode_point(*chain.last().unwrap(), false));
        if was_reversed {
            // Back edges: draw from the original source (bottom) to the original target (top)
            points.reverse();
            let first = points[0];
            let last = *points.last().unwrap();
            let src = &lnodes[*chain.last().unwrap()];
            let tgt = &lnodes[chain[0]];
            let flip = |p: Point, ln: &LNode, towards_exit: bool| -> Point {
                let centre = layer_offset[ln.layer] + layer_main[ln.layer] / 2.0;
                let main = if towards_exit { centre - ln.main / 2.0 } else { centre + ln.main / 2.0 };
                let q = to_xy(ln.pos, main);
                if horizontal { Point { x: q.x, y: p.y } } else { Point { x: p.x, y: q.y } }
            };
            points[0] = flip(first, src, true);
            let n_pts = points.len();
            points[n_pts - 1] = flip(last, tgt, false);
        }
        let section = Section {
            start_point: points[0],
            end_point: *points.last().unwrap(),
            bend_points: points[1..points.len() - 1].to_vec(),
        };
        graph.edges[*ei].sections.push(section);
    }
    // Spread parallel edges (including back edges of 2-cycles) so they do not overlap
    let mut by_pair: HashMap<(usize, usize), Vec<usize>> = HashMap::new();
    for &(ei, a, b) in &links {
        if a != b {
            by_pair.entry((a.min(b), a.max(b))).or_default().push(ei);
        }
    }
    for group in by_pair.values() {
        if group.len() < 2 {
            continue;
        }
        let step = 14.0;
        let centre = (group.len() as f64 - 1.0) / 2.0;
        for (k, &ei) in group.iter().enumerate() {
            let offset = (k as f64 - centre) * step;
            for section in graph.edges[ei].sections.iter_mut() {
                let shift = |p: &mut Point| if horizontal { p.y += offset } else { p.x += offset };
                shift(&mut section.start_point);
                shift(&mut section.end_point);
                section.bend_points.iter_mut().for_each(shift);
            }
        }
    }

    // Self loops
    for &(ei, a, b) in &links {
        if a == b {
            let c = &graph.children[a];
            let (x, y, w, h) = (c.x, c.y, c.width, c.height);
            graph.edges[ei].sections.push(Section {
                start_point: Point { x: x + w, y: y + h * 0.3 },
                end_point: Point { x: x + w, y: y + h * 0.7 },
                bend_points: vec![Point { x: x + w + 20.0, y: y + h * 0.3 }, Point { x: x + w + 20.0, y: y + h * 0.7 }],
            });
        }
    }

    let (w, h) = if horizontal { (total_main, widest) } else { (widest, total_main) };
    graph.width = w + options.padding * 2.0;
    graph.height = h + options.padding * 2.0;
    graph
}

#[wasm_bindgen]
pub fn layout_graph_wasm(val: JsValue) -> Result<JsValue, JsValue> {
    let graph: Graph = serde_wasm_bindgen::from_value(val)?;
    let result = layout(graph, &LayoutOptions::default());
    serde_wasm_bindgen::to_value(&result).map_err(|e| e.into())
}

#[wasm_bindgen]
pub fn layout_graph_wasm_with_options(val: JsValue, options: JsValue) -> Result<JsValue, JsValue> {
    let graph: Graph = serde_wasm_bindgen::from_value(val)?;
    let options: LayoutOptions = if options.is_undefined() || options.is_null() {
        LayoutOptions::default()
    } else {
        serde_wasm_bindgen::from_value(options)?
    };
    let result = layout(graph, &options);
    serde_wasm_bindgen::to_value(&result).map_err(|e| e.into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn node(id: &str) -> Node {
        Node { id: id.into(), width: 100.0, height: 40.0, x: 0.0, y: 0.0 }
    }
    fn edge(id: &str, a: &str, b: &str) -> Edge {
        Edge { id: id.into(), sources: vec![a.into()], targets: vec![b.into()], sections: vec![] }
    }
    fn graph(nodes: &[&str], edges: &[(&str, &str)]) -> Graph {
        Graph {
            id: "root".into(),
            width: 0.0,
            height: 0.0,
            children: nodes.iter().map(|n| node(n)).collect(),
            edges: edges.iter().enumerate().map(|(i, (a, b))| edge(&format!("e{i}"), a, b)).collect(),
        }
    }
    fn find<'a>(g: &'a Graph, id: &str) -> &'a Node {
        g.children.iter().find(|n| n.id == id).unwrap()
    }
    fn overlaps(a: &Node, b: &Node) -> bool {
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    }

    #[test]
    fn empty_graph() {
        let g = layout(graph(&[], &[]), &LayoutOptions::default());
        assert_eq!(g.width, 0.0);
    }

    #[test]
    fn chain_is_layered_top_down() {
        let g = layout(graph(&["a", "b", "c"], &[("a", "b"), ("b", "c")]), &LayoutOptions::default());
        assert!(find(&g, "a").y < find(&g, "b").y);
        assert!(find(&g, "b").y < find(&g, "c").y);
    }

    #[test]
    fn right_direction_lays_out_horizontally() {
        let opts = LayoutOptions { direction: "RIGHT".into(), ..Default::default() };
        let g = layout(graph(&["a", "b"], &[("a", "b")]), &opts);
        assert!(find(&g, "a").x < find(&g, "b").x);
        assert_eq!(find(&g, "a").y, find(&g, "b").y);
    }

    #[test]
    fn nodes_never_overlap() {
        let mut edges = vec![];
        let names: Vec<String> = (0..30).map(|i| format!("n{i}")).collect();
        for i in 1..30 {
            edges.push((names[i / 3].clone(), names[i].clone()));
        }
        let refs: Vec<&str> = names.iter().map(|s| s.as_str()).collect();
        let edge_refs: Vec<(&str, &str)> = edges.iter().map(|(a, b)| (a.as_str(), b.as_str())).collect();
        let g = layout(graph(&refs, &edge_refs), &LayoutOptions::default());
        for i in 0..g.children.len() {
            for j in (i + 1)..g.children.len() {
                assert!(!overlaps(&g.children[i], &g.children[j]), "{} overlaps {}", g.children[i].id, g.children[j].id);
            }
        }
    }

    #[test]
    fn every_edge_gets_a_route_touching_its_nodes() {
        let g = layout(graph(&["a", "b", "c", "d"], &[("a", "b"), ("a", "c"), ("b", "d"), ("a", "d")]), &LayoutOptions::default());
        for e in &g.edges {
            let s = &e.sections[0];
            let src = find(&g, &e.sources[0]);
            let tgt = find(&g, &e.targets[0]);
            assert!((s.start_point.y - (src.y + src.height)).abs() < 1e-6, "edge {} starts at source bottom", e.id);
            assert!((s.end_point.y - tgt.y).abs() < 1e-6, "edge {} ends at target top", e.id);
        }
        // a -> d spans two layers and bends through a dummy
        let long = g.edges.iter().find(|e| e.sources[0] == "a" && e.targets[0] == "d").unwrap();
        assert_eq!(long.sections[0].bend_points.len(), 1);
    }

    #[test]
    fn cycles_are_broken_and_routed() {
        let g = layout(graph(&["a", "b", "c"], &[("a", "b"), ("b", "c"), ("c", "a")]), &LayoutOptions::default());
        for e in &g.edges {
            assert_eq!(e.sections.len(), 1);
        }
        let back = g.edges.iter().find(|e| e.sources[0] == "c").unwrap();
        let c = find(&g, "c");
        // the back edge leaves c (lowest node) from its top towards a
        assert!((back.sections[0].start_point.y - c.y).abs() < 1e-6);
    }

    #[test]
    fn parallel_edges_do_not_overlap() {
        let g = layout(graph(&["a", "b"], &[("a", "b"), ("b", "a")]), &LayoutOptions::default());
        let x0 = g.edges[0].sections[0].start_point.x;
        let x1 = g.edges[1].sections[0].end_point.x;
        assert!((x0 - x1).abs() >= 10.0);
    }

    #[test]
    fn self_loops_are_routed() {
        let g = layout(graph(&["a"], &[("a", "a")]), &LayoutOptions::default());
        assert_eq!(g.edges[0].sections[0].bend_points.len(), 2);
    }

    #[test]
    fn barycenter_removes_simple_crossings() {
        // a1->b2, a2->b1 would cross in input order
        let g = layout(graph(&["a1", "a2", "b1", "b2"], &[("a1", "b2"), ("a2", "b1")]), &LayoutOptions::default());
        let (a1, a2, b1, b2) = (find(&g, "a1"), find(&g, "a2"), find(&g, "b1"), find(&g, "b2"));
        assert_eq!(a1.x < a2.x, b2.x < b1.x);
    }

    #[test]
    fn large_graphs_are_fast() {
        let count = 2000;
        let names: Vec<String> = (0..count).map(|i| format!("n{i}")).collect();
        let refs: Vec<&str> = names.iter().map(|s| s.as_str()).collect();
        let edges: Vec<(&str, &str)> = (1..count).map(|i| (refs[(i - 1) / 4], refs[i])).collect();
        let start = std::time::Instant::now();
        let g = layout(graph(&refs, &edges), &LayoutOptions::default());
        assert_eq!(g.children.len(), count);
        assert!(start.elapsed().as_secs_f64() < 2.0);
    }
}
