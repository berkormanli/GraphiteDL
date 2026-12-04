# GraphiteDL Examples

This directory contains comprehensive examples for all Graphite diagram types.

## Diagram Types

### [Flowcharts](./flowcharts/)
- Basic flow
- Decision flows
- Parallel processing
- Swimlanes
- Node shapes
- Styling and themes

### [Sequence Diagrams](./sequence/)
- Request-response
- Authentication flows
- Async processing
- Loops and conditionals
- Self-calls

### [ERD (Entity-Relationship)](./erd/)
- Basic entities
- Blog schema
- E-commerce model
- Library system
- Cardinality notation

### [Class Diagrams](./class/)
- Basic class
- Inheritance
- Relationships (composition, aggregation)
- Interfaces
- Full business model

### [State Diagrams](./state/)
- Simple state machine
- Order processing
- User sessions
- Nested states
- Error handling

### [C4 Model](./c4/)
- Context level
- Container level
- Component level
- System boundaries
- External integrations

### [Gantt Charts](./gantt/)
- Basic timeline
- With dependencies
- Software release
- Multiple tracks
- Milestones

### [Mind Maps](./mindmap/)
- Simple mind map
- Multi-level branches
- Learning plans
- Decision trees
- Organizational charts

### [Timelines](./timeline/)
- Product launch with periods
- History with years
- Sprints with plain numbers

### [Git Graphs](./gitgraph/)
- Feature branches
- Git flow with tags
- Hotfix from an older commit

### [Network Diagrams](./network/)
- Basic topology
- Data center
- Cloud architecture
- Microservices
- Container infrastructure

## Running Examples

The numbered files in this directory (`01-basic-flowchart.gr` … `12-gitgraph-release.gr`)
are complete, renderable diagrams. Each sub-directory README contains many more snippets.

### Using the CLI

```bash
# Render a single example
graphite render examples/01-basic-flowchart.gr -o output.svg

# Render every example to SVG and PNG in one go
graphite build examples --format svg,png --out-dir output

# Export to draw.io / Lucidchart
graphite render examples/06-c4-banking.gr --renderer drawio
```

### Using the Library

```typescript
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';

async function render(source: string): Promise<string> {
  const diagram = parseGraphiteOrThrow(source);
  const layout = await layoutDiagram(diagram);
  return renderSVG(diagram, layout);
}
```

## Quick Reference

### Flowchart Syntax

```
flowchart {
  A "Node 1"
  B "Node 2"
  
  A -> B : "label"
}
```

### Sequence Syntax

```
sequence {
  actor1 "Actor 1"
  actor2 "Actor 2"
  
  actor1 -> actor2 : "message"
  activate actor2
  actor2 --> actor1 : "response"
  deactivate actor2
}
```

### ERD Syntax

```
erd {
  Users {
    pk id: integer
    email: string
  }
  
  Posts {
    pk id: integer
    title: string
  }
  
  Users ||--o{ Posts
}
```

### Class Syntax

```
class {
  class User {
    - id: integer
    + getName(): string
  }
  
  User --|> Entity
}
```

### State Syntax

```
state {
  [*] -> Idle
  Idle -> Running : start
  Running -> Idle : stop
}
```

### C4 Syntax

```
c4 {
  person user "User"
  container app "App"
  
  user -> app : "uses"
}
```

### Gantt Syntax

```
gantt {
  task design "Design" [start: 0, duration: 5]
  task build "Build" [start: 5, duration: 10, dependsOn: design]
  milestone done "Done!" : 15
}
```

### Mind Map Syntax

```
mindmap {
  Root "Central Topic" {
    Branch1 "Branch 1"
    Branch2 "Branch 2"
  }
}
```

### Swimlane Syntax

```
flowchart {
  lane sales "Sales" { lead "Lead" -> deal "Deal" }
  lane ops "Operations" { setup "Set up account" }
  deal -> setup
}
```

### Timeline Syntax

```
timeline {
  event launch "Launch" : "2024-03-01"
  period beta "Beta" [start: "2024-01-01", end: "2024-02-15"]
}
```

### Git Graph Syntax

```
gitgraph {
  commit "Initial commit"
  branch feature
  commit "Work"
  checkout main
  merge feature [tag: "v1.0"]
}
```

### Network Syntax

```
net {
  node internet "Internet"
  node server "Server" [icon: "net.server"]
  
  internet -> server
}
```

## Contributing

To add new examples:
1. Add the example to the appropriate subdirectory
2. Include comments explaining the syntax
3. Show both simple and advanced usage
4. Update this README if adding a new category
