# Flowchart Examples

Flowcharts are the most common diagram type, showing processes and decision flows.

## Basic Flowchart

The simplest flowchart with three nodes and connections.

```
flowchart {
  A "Start"
  B "Process"
  C "End"
  
  A -> B
  B -> C
}
```

## Decision Flow

Shows conditional branching with diamond decision nodes.

```
flowchart {
  start "Start"
  decide "Is valid?"
  process "Process Data"
  error "Log Error"
  end "End"
  
  start -> decide
  decide -> process : "Yes"
  decide -> error : "No"
  process -> end
  error -> end
}
```

## Parallel Flow

Multiple processes running concurrently.

```
flowchart {
  init "Initialize"
  task1 "Task A"
  task2 "Task B"
  task3 "Task C"
  merge "Merge Results"
  finish "Finish"
  
  init -> task1
  init -> task2
  init -> task3
  task1 -> merge
  task2 -> merge
  task3 -> merge
  merge -> finish
}
```

## Node Shapes

Different shapes for different node types.

```
flowchart {
  start "(Start)" [shape: circle]
  rect "Process" [shape: rect]
  decision "Decision?" [shape: diamond]
  end "(End)" [shape: circle]
  
  start -> rect
  rect -> decision
  decision -> end : "Yes"
}
```

## Styling Nodes

Customize the appearance of individual nodes.

```
flowchart {
  node1 "Important" [fill: "#ffcccc", stroke: "#cc0000"]
  node2 "Normal" [fill: "#ccffcc", stroke: "#00cc00"]
  node3 "Warning" [fill: "#ffffcc", stroke: "#cccc00"]
  
  node1 -> node2
  node2 -> node3
}
```

## Using Style Blocks

Define consistent styling for groups of nodes.

```
flowchart {
  frontend "React App"
  api "REST API"
  db "Database"
  
  frontend -> api
  api -> db
  
  style frontend {
    fill: "#e0f0ff",
    stroke: "#336699"
  }
  
  style api {
    fill: "#f0e0ff",
    stroke: "#663399"
  }
  
  style db {
    fill: "#ffe0e0",
    stroke: "#993333"
  }
}
```

## Swimlanes

`lane` blocks split a flowchart into lanes, one per team, system or role. Each node stays in the
lane it is declared (or first used) in; edges can cross lanes. Lanes are stacked top to bottom
and the flow runs left to right; render with `-d DOWN` for side-by-side lanes and a downward flow.

```
flowchart {
  lane customer "Customer" {
    order "Place order" -> pay "Pay"
  }
  lane shop "Shop" {
    check "In stock?" {}
    ship "Ship"
  }
  pay -> check
  check -> ship : "yes"
  check -> order : "no"
}
```
