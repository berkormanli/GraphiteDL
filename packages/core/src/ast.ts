export interface GraphiteDiagram {
  type: 'flowchart' | 'sequence' | 'erd' | 'class' | 'state' | 'c4' | 'gantt' | 'mindmap' | 'net' | 'timeline' | 'gitgraph';
  elements: DiagramElement[];
}

/** Every diagram type keyword, in the order they are documented. */
export const DIAGRAM_TYPES: GraphiteDiagram['type'][] = [
  'flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net', 'timeline', 'gitgraph'
];

export type DiagramElement = 
  | NodeDefinition 
  | EdgeDefinition 
  | StyleBlock 
  | SequenceAction 
  | NoteDefinition
  | ERDEntity
  | ERDRelationship
  | ClassDefinition
  | ClassRelationship
  | VariableDefinition
  | MixinDefinition
  | ImportDefinition
  | C4Element
  | C4Boundary
  | GanttTask
  | GanttMilestone
  | MindMapNode
  | FlowchartLane
  | TimelineEvent
  | TimelinePeriod
  | GitCommand;

/** A swimlane in a flowchart: `lane ops "Operations" { ... }` */
export interface FlowchartLane {
  type: 'lane';
  id: string;
  label: string;
  children: DiagramElement[];
  properties?: Record<string, string>;
}

/** A point in time on a timeline: `event launch "Launch" : "2024-03-01"` */
export interface TimelineEvent {
  type: 'timeline-event';
  id: string;
  label: string;
  /** Date (`"2024-03-01"`, `"2024-03"`), year (`1969`) or plain number */
  at: string;
  properties?: Record<string, string>;
}

/** A span of time on a timeline: `period beta "Beta" [start: "2024-01-01", end: "2024-02-15"]` */
export interface TimelinePeriod {
  type: 'timeline-period';
  id: string;
  label: string;
  start: string;
  /** End date; when omitted, `duration` (days or `2w`, `3m`...) is used instead */
  end?: string;
  duration?: string;
  properties?: Record<string, string>;
}

/**
 * One statement of a git graph, applied in order:
 * `commit [id] ["message"]`, `branch name [from: ref]`, `checkout name`, `merge name [id] ["message"]`
 */
export interface GitCommand {
  type: 'git';
  command: 'commit' | 'branch' | 'checkout' | 'merge';
  /** Commit id (commit/merge) or branch name (branch/checkout) */
  id?: string;
  /** Branch being merged (merge) */
  ref?: string;
  message?: string;
  properties?: Record<string, string>;
}

export interface GanttTask {
  type: 'gantt-task';
  id: string;
  label: string;
  start?: string; // Date string or offset
  duration?: string; // e.g. "5d"
  dependencies?: string[];
  properties?: Record<string, string>;
}

export interface GanttMilestone {
  type: 'gantt-milestone';
  id: string;
  label: string;
  at: string;
  properties?: Record<string, string>;
}

export interface MindMapNode {
  type: 'mindmap-node';
  id: string;
  label: string;
  children?: MindMapNode[];
}

export interface C4Element {
  type: 'c4-element';
  c4Type: 'person' | 'system' | 'container' | 'component';
  id: string;
  label: string;
  description?: string;
  technology?: string;
  properties?: Record<string, string>;
}

export interface C4Boundary {
  type: 'c4-boundary';
  id: string;
  label: string;
  children: DiagramElement[];
}

export interface ImportDefinition {
  type: 'import';
  path: string;
}

export interface VariableDefinition {
  type: 'variable';
  name: string;
  value: string;
}

export interface MixinDefinition {
  type: 'mixin';
  name: string;
  styles: Record<string, string>;
}

export interface NodeDefinition {
  type: 'node';
  id: string;
  label?: string;
  shape?: string;
  properties?: Record<string, string>;
  children?: DiagramElement[];
}

export interface EdgeDefinition {
  type: 'edge';
  from: string;
  to: string;
  label?: string;
  arrowType?: '->' | '<--' | '-->' | '<->' | 'o--' | '--o' | '||--o{';
  properties?: Record<string, string>;
}

export interface StyleBlock {
  type: 'style';
  target: string;
  styles: Record<string, string>;
}

export interface SequenceAction {
  type: 'action';
  action: 'activate' | 'deactivate';
  target: string;
}

export interface NoteDefinition {
  type: 'note';
  target: string;
  text: string;
  properties?: Record<string, string>;
}

export interface ERDEntity {
  type: 'entity';
  id: string;
  attributes: ERDAttribute[];
}

export interface ERDAttribute {
  name: string;
  dataType?: string;
  isPrimaryKey?: boolean;
}

export interface ERDRelationship {
  type: 'relationship';
  from: string;
  to: string;
  cardinality: string;
  label?: string;
}

export interface ClassDefinition {
  type: 'class-def';
  id: string;
  /** `interface Foo {}` or `abstract class Foo {}` */
  stereotype?: 'interface' | 'abstract';
  fields: ClassMember[];
  methods: ClassMember[];
}

export interface ClassMember {
  visibility?: '+' | '-' | '#' | '~';
  name: string;
  type?: string;
  parameters?: string; // For methods
}

export interface ClassRelationship {
  type: 'class-rel';
  from: string;
  to: string;
  relType: '--|>' | '*--' | 'o--' | '-->' | '..|>' | '..>';
  /** Optional crow's-foot cardinality (e.g. `||--o{`) when used in class diagrams */
  cardinality?: string;
  label?: string;
}
