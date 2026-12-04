# GraphiteDL Diagram Syntax Reference

Complete syntax documentation for the GraphiteDL text-to-diagram DSL.

---

## Table of Contents

1. [General Syntax](#general-syntax)
2. [Flowcharts](#flowcharts)
3. [Sequence Diagrams](#sequence-diagrams)
4. [ERD Diagrams](#erd-diagrams)
5. [Class Diagrams](#class-diagrams)
6. [State Diagrams](#state-diagrams)
7. [C4 Diagrams](#c4-diagrams)
8. [Gantt Charts](#gantt-charts)
9. [Mind Maps](#mind-maps)
10. [Network Diagrams](#network-diagrams)
11. [Timelines](#timelines)
12. [Git Graphs](#git-graphs)
13. [Common Elements](#common-elements)
14. [Style & Variables](#style--variables)

---

## General Syntax

### Comments

```
// Single line comment
/* Multi-line comment */
```

### Diagram Type Declaration

Each diagram type is declared with a keyword followed by curly braces containing the diagram elements:

```
flowchart { ... }
sequence { ... }
erd { ... }
class { ... }
state { ... }
c4 { ... }
gantt { ... }
mindmap { ... }
net { ... }
timeline { ... }
gitgraph { ... }
```

**Note:** `flowchart` is the default - if no keyword is specified, the parser assumes flowchart syntax.

### Property Syntax

Properties are specified in square brackets as key-value pairs:

```
[node_id] "Label" [key1: value1, key2: value2]
```

---

## Flowcharts

### Starting a Flowchart

```
flowchart { ... }
```

Or simply omit the keyword for implicit flowchart:

```
node1 -> node2
```

### Node Syntax

```gr
// Basic node with ID and label
node_id "Display Label"

// Node with optional properties
node_id "Label" [shape: rectangle, fill: "#ffffff"]

// Nodes can be chained
start "Start" -> middle "Middle" -> end "End"
```

### Node Shapes

A shape marker can follow the label, or the shape can be given as a property:

| Shape | Marker | Property | Description |
|-------|--------|----------|-------------|
| Rectangle | `id "Label" []` | `[shape: rect]` | Standard process box (default) |
| Rounded | `id "Label" ()` | `[shape: rounded]` | Rounded rectangle |
| Diamond | `id "Label" {}` | `[shape: diamond]` | Decision/condition (an empty block) |
| Stadium | `id "Label" [[]]` | `[shape: stadium]` | Terminal/pill shape |
| Cylinder | `id "Label" [( )]` | `[shape: cylinder]` | Database |
| Circle | `id "Label" (())` | `[shape: circle]` | Start/End point |
| Parallelogram | | `[shape: parallelogram]` | Input/output |
| Hexagon | | `[shape: hexagon]` | Preparation |

### Node Properties

| Property | Example | Description |
|----------|---------|-------------|
| `fill`, `stroke`, `color` | `fill: "#e0f0ff"` | Colours (variables allowed) |
| `strokeWidth` | `strokeWidth: 3` | Border width |
| `shape` | `shape: diamond` | See the table above |
| `icon` | `icon: "net.server"` | Icon (network/cloud diagrams) |
| `mixin` | `mixin: box` | Apply a mixin |
| `x`, `y` | `x: 120, y: 40` | Pin the node at a position (written by drag-and-drop in the previews) |
| `layout.*` | `layout.direction: RIGHT` | Any ELK option for this node's sub-graph |

### Groups

A node with a block becomes a container; edges may cross group borders:

```gr
flowchart {
  backend "Backend" {
    api "API" -> db "Database"
  }
  client "Client" -> api
}
```

### Swimlanes

`lane id "Label" { ... }` blocks split a flowchart into lanes (one per team, system or role):

```gr
flowchart {
  lane customer "Customer" {
    order "Place order" -> pay "Pay"
  }
  lane shop "Shop" [fill: "#f0f5ff"] {
    check "In stock?" {}
    ship "Ship"
  }
  pay -> check
  check -> ship : "yes"
  check -> order : "no"
}
```

- A node belongs to the lane it is declared in, or else the lane whose edges first mention it.
  Nodes outside every lane go into an extra, unlabelled lane at the end.
- Edges may cross lanes and can be written inside or outside the lane blocks.
- Lanes are stacked top to bottom and the flow runs left to right. With `--direction DOWN`
  (`-d DOWN`) the lanes sit side by side and the flow runs downwards.
- Lane properties: `fill` (band colour), `header` (header colour), `color` (label colour).
- Lanes are top-level only. Groups and lanes nested inside a lane are flattened into it.

### Edge/Arrow Syntax

```gr
// Forward arrow
A -> B

// Backward arrow
A <-- B

// Bidirectional arrow
A <-> B

// Long arrow (dashed typically)
A --> B

// Async / fire-and-forget (open circle end)
A --o B

// Labeled edge (quotes are optional for labels on one line)
A -> B : "label text"
A -> B : label text

// Edge with properties
A -> B [stroke: blue, label: "Yes"]
A -> B [style: dashed]       // or dotted

// Chains, with inline labels for each node
start "Start" -> middle "Middle" -> end "End" : "last edge label"
```

### Flowchart Example

```gr
flowchart {
  start "Start"
  decision "Valid input?"
  process "Process data"
  save "Save to DB"
  error "Log error"
  end "End"
  
  start -> decision
  decision -> process : "Yes"
  decision -> error : "No"
  process -> save
  save -> end
  error -> end
}
```

---

## Sequence Diagrams

### Starting a Sequence Diagram

```
sequence { ... }
```

### Participant/Actor Syntax

```gr
// Basic participant
client "Client App"

// Participant with properties
gateway "API Gateway" [fill: "#e0f0ff"]
```

### Message/Action Syntax

```gr
// Synchronous message (solid arrow)
A -> B : "action"

// Return message (dashed or dotted arrow)
B <-- A : "response"

// Self-message
A -> A : "internal action"

// Async message (open circle)
A --o B : "event"
```

The left-hand side of a message is always the sender; `-->` and `<--` both draw a dashed reply.
Participants are ordered by first appearance; declare them up front to control the order.

### Activation Bars

```gr
// Activate a participant (creates activation bar)
activate participant_id

// Deactivate a participant (removes activation bar)
deactivate participant_id
```

### Note Syntax

```gr
note participant_id "Note text here"
```

### Sequence Diagram Example

```gr
sequence {
  client "Client App"
  gateway "API Gateway"
  auth "Auth Service"
  users "User Database"
  
  client -> gateway : "POST /login"
  activate gateway
  
  gateway -> auth : "validate(user, pass)"
  activate auth
  
  auth -> users : "SELECT * FROM users WHERE..."
  activate users
  
  users <-- auth : "user record"
  deactivate users
  
  auth <-- gateway : "JWT token"
  deactivate auth
  
  gateway <-- client : "200 OK + JWT"
  deactivate gateway
}
```

---

## ERD Diagrams

### Starting an ERD

```
erd { ... }
```

### Entity Syntax

```gr
entity_name {
  pk attribute_name : data_type
  attribute_name : data_type
  ...
}
```

- Use `pk` prefix for primary key attributes
- Format: `attribute_name: data_type`
- Complex types can be quoted: `tags: "varchar(32)[]"`

### Attribute Types

```gr
// Primary key
pk id : integer

// Regular attributes
name : string
email : string
price : decimal
created_at : timestamp
```

### Relationship Syntax

```gr
// One-to-Many (||--o{)
entity1 ||--o{ entity2 : "relationship label"

// Many-to-One (o{--||)
entity1 o{--|| entity2 : "relationship label"

// One-to-One (||--||)
entity1 ||--|| entity2 : "relationship label"

// Many-to-Many (}o--o{)
entity1 }o--o{ entity2 : "relationship label"
```

### Relationship Cardinality Symbols

| Symbol | Meaning |
|--------|---------|
| `||` | Exactly one |
| `o{` | Zero or more (crow's foot) |
| `}o` | Zero or more (reverse crow's foot) |
| `\|\|--o{` | One to Many |
| `o{--\|\|` | Many to One |
| `\|\|--\|\|` | One to One |
| `}o--o{` | Many to Many |

### ERD Example

```gr
erd {
  customers {
    pk id: integer
    name: string
    email: string
    created_at: timestamp
  }
  
  products {
    pk id: integer
    name: string
    price: decimal
    stock: integer
  }
  
  orders {
    pk id: integer
    customer_id: integer
    status: string
    total: decimal
    created_at: timestamp
  }
  
  order_items {
    pk id: integer
    order_id: integer
    product_id: integer
    quantity: integer
    price: decimal
  }
  
  categories {
    pk id: integer
    name: string
    description: text
  }
  
  product_categories {
    product_id: integer
    category_id: integer
  }
  
  customers ||--o{ orders : "places"
  orders ||--o{ order_items : "contains"
  products ||--o{ order_items : "ordered in"
  products }o--o{ categories : "categorized as"
}
```

---

## Class Diagrams

### Starting a Class Diagram

```
class { ... }
```

### Class Definition Syntax

```gr
class ClassName {
  visibility name : type
  visibility method() : returnType
  ...
}

interface Repository { + find(id: string): Entity }
abstract class Shape { # area(): number }
```

The `class` keyword is optional (`ClassName { ... }` works too). Interfaces and abstract classes
are rendered with a «stereotype».

### Visibility Modifiers

| Symbol | Meaning |
|--------|---------|
| `+` | Public |
| `-` | Private |
| `#` | Protected |
| `~` | Package/Internal |

### Field/Attribute Syntax

```gr
- fieldName : dataType
+ publicField : string
# protectedField : integer
~ packageField : boolean
```

### Method Syntax

```gr
+ methodName() : returnType
+ methodName(param1, param2) : returnType
+ methodName(id: string, tags: Tag[]) : User[]
- privateMethod() : void
+ load(key: string) : "Promise<User | undefined>"   // quote complex types
+ parse("raw: Record<string, unknown>") : Config     // or a quoted parameter list
```

### Relationship Syntax

```gr
// Inheritance (--|>)
ClassA --|> ClassB

// Composition (*--)
Container *-- Content : "contains"

// Aggregation (o--)
ClassA o-- ClassB : "has"

// Regular association (--> or ->)
ClassA --> ClassB : "uses"

// Realization / implementation (..|>)
UserRepository ..|> Repository

// Dependency (..>)
Controller ..> Service : "calls"

// Associations with crow's-foot multiplicity
User ||--o{ Order : places
```

### Class Relationship Symbols

| Symbol | Meaning |
|--------|---------|
| `--\|>` | Inheritance (extends) |
| `*--` | Composition |
| `o--` | Aggregation |
| `-->` | Association |
| `..\|>` | Realization (implements) |
| `..>` | Dependency |

### Class Diagram Example

```gr
class {
  class Entity {
    - id: integer
    + getId(): integer
  }
  
  class User {
    - id: integer
    - email: string
    - passwordHash: string
    + login(username, password): boolean
    + logout(): void
    + updateProfile(data): boolean
  }
  
  class Order {
    - id: integer
    - status: string
    - total: decimal
    + calculateTotal(): decimal
    + addItem(product, qty): void
    + removeItem(product): void
  }
  
  class Product {
    - id: integer
    - name: string
    - price: decimal
    - stock: integer
    + isAvailable(): boolean
    + reduceStock(quantity): void
  }
  
  class Payment {
    - id: integer
    - amount: decimal
    - method: string
    - status: string
    + process(): boolean
    + refund(): boolean
  }
  
  User --|> Entity
  Order --|> Entity
  Product --|> Entity
  Payment --|> Entity
  
  Order *-- OrderItem : contains
  Order ||--|| Payment : pays with
  User ||--o{ Order : places
  Product ||--o{ OrderItem : ordered in
}
```

---

## State Diagrams

### Starting a State Diagram

```
state { ... }
```

### State Syntax

```gr
// Simple state
StateName

// State with internal elements
StateName {
  // Can include actions, internal transitions
}
```

Composite states contain their own states and transitions:

```gr
state Processing {
  [*] -> Validate
  Validate -> Charge : ok
  Charge -> [*]
}
```

### Transition Syntax

```gr
// From state to state with trigger (multi-word triggers need no quotes)
StateA -> StateB : trigger
StateA -> StateB : user clicks retry

// Start state to initial state
[*] -> InitialState

// Final state
FinalState -> [*]
```

### State Diagram Example

```gr
state {
  [*] -> Created
  Created -> Pending : submit
  Pending -> Processing : startProcessing
  Processing -> Shipped : ship
  Shipped -> Delivered : deliver
  Delivered -> [*]
  
  Processing -> Cancelled : cancel
  Pending -> Cancelled : cancel
  Created -> Cancelled : cancel
  
  Shipped -> Returned : return
  Returned -> Refunded : refund
  Refunded -> [*]
  
  Processing -> Failed : fail
  Failed -> Processing : retry
  Failed -> Cancelled : giveUp
}
```

---

## C4 Diagrams

### Starting a C4 Diagram

```
c4 { ... }
```

### C4 Element Types

```gr
// Person
person id "Label" [description: "description text"]
person customer "Customer" [description: "User of the banking portal"]

// System
system id "Label" [description: "description", technology: "tech stack"]
system payment "Payment System" [technology: "Stripe", description: "Processes payments"]

// Container
container id "Label" [technology: "tech", description: "description"]
container api "REST API" [technology: "Node.js", description: "Main API"]

// Component
component id "Label" [technology: "tech", description: "description"]
```

### C4 Boundary Syntax

```gr
boundary boundary_id "Label" {
  // Child elements
}
boundary api "API Tier" {
  container userSvc "User Service" [technology: "Java/Spring"]
  container orderSvc "Order Service" [technology: "Go"]
}
```

### C4 Properties

| Property | Description |
|----------|-------------|
| `description` | Human-readable description |
| `technology` | Technology stack used |

### C4 Example

```gr
c4 {
  person customer "Customer" [description: "User of the banking portal"]
  
  boundary web "Web Tier" {
    container spa "Single Page App" [technology: "React 18", description: "Customer interface"]
    container nginx "Nginx" [technology: "Reverse Proxy", description: "SSL termination"]
  }
  
  boundary api "API Tier" {
    container gateway "API Gateway" [technology: "Kong", description: "Routing & Rate limiting"]
    container userSvc "User Service" [technology: "Java/Spring", description: "User management"]
  }
  
  customer -> spa : "HTTPS"
  spa -> nginx
  nginx -> gateway
  gateway -> userSvc
}
```

---

## Gantt Charts

### Starting a Gantt Chart

```
gantt { ... }
```

### Task Syntax

```gr
task task_id "Label" [start: offset, duration: value, dependsOn: task_id]
```

| Property | Description | Example |
|----------|-------------|---------|
| `start` | Start offset in days, or an ISO date. Omit it to start when all dependencies finish | `start: 0` or `start: "2024-01-15"` |
| `duration` | Days, or a value with a unit: `d`, `w` (weeks), `h` (hours), `m` (months) | `duration: 5`, `duration: 2w` |
| `dependsOn` | Dependency on other tasks (drawn as arrows) | `dependsOn: planning` or `dependsOn: task1, task2` |

### Task Dependencies

```gr
// Single dependency
task backend "Backend" [dependsOn: design]

// Multiple dependencies
task api "API Integration" [dependsOn: backend, frontend]
```

### Milestone Syntax

```gr
milestone milestone_id "Label" : at
milestone designReview "Design Review" : 5
milestone launch "Product Launch" : "2024-03-01"
milestone codeFreeze "Code Freeze" : build      // at the end of task `build`
```

### Gantt Example

```gr
gantt {
  task planning "Project Planning" [start: 0, duration: 2]
  task design "System Design" [start: 2, duration: 3, dependsOn: planning]
  task ui "UI/UX Design" [start: 5, duration: 2, dependsOn: design]
  
  task backend "Backend Development" [start: 5, duration: 10, dependsOn: design]
  task frontend "Frontend Development" [start: 7, duration: 8, dependsOn: ui]
  
  task api "API Integration" [start: 15, duration: 3, dependsOn: backend, frontend]
  
  task testing "QA Testing" [start: 18, duration: 4, dependsOn: api]
  
  milestone designReview "Design Review" : 5
  milestone beta "Beta Release" : 18
  milestone launch "Production Launch" : 25
}
```

---

## Mind Maps

### Starting a Mind Map

```
mindmap { ... }
```

### Node Syntax

```gr
// Root node
RootId "Root Label" {
  child1 "Child 1"
  child2 "Child 2" {
    grandchild1 "Grandchild 1"
    grandchild2 "Grandchild 2"
  }
}
```

### Hierarchical Structure

Mind maps support nested children using curly braces:

```gr
parent "Parent Node" {
  child1 "First Child"
  child2 "Second Child" {
    grandchild1 "Level 3"
    grandchild2 "Level 3"
  }
}
```

### Mind Map Example

```gr
mindmap {
  Root "New Product" {
    Vision "Product Vision" {
      Mission "Mission Statement"
      Values "Core Values"
    }
    
    Users "Target Users" {
      Primary "Primary Users"
      Secondary "Secondary Users"
    }
    
    Features "Core Features" {
      Auth "Authentication" {
        Login "Email/Password"
        OAuth "Social Login"
      }
      Dashboard "Dashboard" {
        Analytics "Analytics"
        Reports "Reports"
      }
    }
    
    Technical "Technical" {
      Frontend "Frontend" {
        React "React"
        TypeScript "TypeScript"
      }
      Backend "Backend" {
        Node "Node.js"
        Postgres "PostgreSQL"
      }
    }
  }
}
```

---

## Network Diagrams

### Starting a Network Diagram

```
net { ... }
```

### Node Syntax

```gr
node node_id "Label" [icon: icon_name, fill: color]
```

| Property | Description | Example |
|----------|-------------|---------|
| `icon` | Icon identifier | `icon: "net.server"`, `icon: "cloud"`, `icon: "net.db"` |
| `fill` | Fill color (hex) | `fill: "#e0f0ff"` |

### Network Icon Types

| Icon | Description |
|------|-------------|
| `cloud` | Cloud icon |
| `net.server` | Server |
| `net.firewall` | Firewall |
| `net.switch` | Network switch |
| `net.db` | Database |
| `net.router` | Router |
| `net.cloud` | Cloud service |

### Boundary Syntax

```gr
boundary zone_id "Zone Label" {
  node server1 "Server 1"
  node server2 "Server 2"
}
```

### Network Example

```gr
net {
  node internet "Internet" [icon: "cloud", fill: "#e0f0ff"]
  
  boundary security "Security Layer" {
    node waf "WAF" [icon: "net.firewall", fill: "#ffe0e0"]
    node lb "Load Balancer" [icon: "net.switch", fill: "#ffe0e0"]
  }
  
  boundary web "Web Tier" {
    node web1 "Web Server 1" [icon: "net.server", fill: "#e0ffe0"]
    node web2 "Web Server 2" [icon: "net.server", fill: "#e0ffe0"]
  }
  
  boundary data "Data Tier" {
    node db1 "Primary DB" [icon: "net.db", fill: "#ffffe0"]
    node db2 "Replica DB" [icon: "net.db", fill: "#ffffe0"]
    node cache "Redis Cache" [icon: "net.server", fill: "#ffe0ff"]
  }
  
  internet -> waf
  waf -> lb
  lb -> web1
  lb -> web2
  
  web1 -> db1
  api1 -> cache
  
  db1 -> db2 : "Replication"
}
```

---

## Timelines

### Starting a Timeline

```
timeline { ... }
```

### Event Syntax

An event is a point in time, drawn as a card connected to the axis:

```gr
event id "Label" : "2024-03-01"
event id "Label" [at: "2024-03", description: "Optional second line"]
event moon "Moon landing" : 1969
```

### Period Syntax

A period is a span of time, drawn as a bar under the axis:

```gr
period id "Label" [start: "2024-01-01", end: "2024-02-15"]
period id "Label" [start: "2024-02-01", duration: 6w]
```

| Property | Applies to | Description |
|----------|-----------|-------------|
| `at` | event | Date (instead of `: date`) |
| `start`, `end` | period | Start and end (also `from`, `to`) |
| `duration` | period | Instead of `end`: days, or `w` weeks, `m` months, `y` years (`6w`, `3m`, `1y`) |
| `description` | both | Extra line(s) of text on the card |
| `fill` | both | Colour (defaults to a palette) |

### Dates

- `"YYYY-MM-DD"` and `"YYYY-MM"` are calendar dates (quote them).
- Bare numbers are years on a calendar axis (`1969`), or plain numbers when the timeline uses
  no calendar dates at all (sprints, weeks, versions). Quote negative years: `"-500"`.
- The axis picks year, month or day ticks to fit the span.

### Timeline Example

```gr
timeline {
  period design "Design" [start: "2024-01-08", end: "2024-02-23"]
  period build "Build" [start: "2024-02-12", duration: 10w]
  event kickoff "Kickoff" : "2024-01-08"
  event launch "1.0 launch" [at: "2024-06-17", description: "General availability"]
}
```

---

## Git Graphs

### Starting a Git Graph

```
gitgraph { ... }
```

### Statements

Statements are applied in order, like running git commands:

```gr
commit                              // a commit on the current branch
commit c1 "Message" [tag: "v1.0"]   // optional id, message and tag
branch develop                      // create a branch at the current commit and switch to it
branch hotfix [from: c1]            // ...or at a commit id / another branch
checkout main                       // switch branch
merge develop                       // merge commit on the current branch
merge develop m1 "Message" [tag: "v2.0"]
```

- The first branch is `main`. Start the file with `checkout <name>` to use another name.
- Quote branch names that contain `/` or `-`: `branch "feature/login"`.
- The optional id and message must be on the same line as `commit` / `merge`.
- Merges get the message `Merge branch '<name>'` unless you give one.
- `branch name [color: "#hex"]` overrides the lane colour.

### Git Graph Example

```gr
gitgraph {
  commit "Initial commit"
  branch develop
  commit "Set up CI"
  branch "feature/login"
  commit "Login form"
  checkout develop
  merge "feature/login"
  checkout main
  merge develop [tag: "v1.0.0"]
}
```

The graph is drawn like `git log --graph`: one row per commit from oldest to newest, one coloured
lane per branch, branch names on branch tips and tags beside their commits. The terminal
renderer prints it as text.

---

## Common Elements

### Notes

Notes can be attached to targets in sequence diagrams:

```gr
note target_id "Note text here"
note db "Looking up user..."
```

### Imports

Import external graph files:

```gr
@import "styles.gr"
@import "components.gr"
```

---

## Style & Variables

### Variable Definition

```gr
set variable_name = value
set brand = "#336699"
set surface = "#f5f5f5"
```

### Mixin Definition

```gr
mixin mixin_name {
  property1: value1,
  property2: value2
}

mixin box {
  fill: surface,
  stroke: brand
}
```

### Style Block

```gr
style target_id {
  property1: value1,
  property2: value2
}

style myNode {
  fill: "#ffffff",
  stroke: "#000000",
  strokeWidth: 2
}
```

### Using Mixins

Reference mixins in node properties:

```gr
node core "Core System" [mixin: box]
node api "API Layer" [mixin: box]
```

### Variables & Mixins Example

**styles.gr:**
```gr
set brand = "#336699"
set surface = "#f0f5ff"

mixin box {
  fill: surface,
  stroke: brand
}
```

**main.gr:**
```gr
@import "styles.gr"

node core "Core System" [mixin: box]
node api "API Layer" [mixin: box]

api -> core : "calls"
```

---

## Quick Reference

### Diagram Type Keywords

| Keyword | Diagram Type |
|---------|-------------|
| `flowchart` | Flowchart (default) |
| `sequence` | Sequence Diagram |
| `erd` | Entity-Relationship Diagram |
| `class` | UML Class Diagram |
| `state` | State Diagram |
| `c4` | C4 Model Diagram |
| `gantt` | Gantt Chart |
| `mindmap` | Mind Map |
| `net` | Network Diagram |

### Edge/Relationship Arrow Types

| Arrow | Type |
|-------|------|
| `->` | Forward arrow |
| `<--` | Backward arrow |
| `-->` | Long/dashed arrow |
| `<->` | Bidirectional |
| `--o` | Async message (open circle) |
| `..\|>` | Realization |
| `..>` | Dependency |
| `--\|>` | Inheritance |
| `*--` | Composition |
| `o--` | Aggregation |
| `\|\|--o{` | ERD One-to-Many |
| `o{--\|\|` | ERD Many-to-One |
| `\|\|--\|\|` | ERD One-to-One |
| `}o--o{` | ERD Many-to-Many |

### Visibility Modifiers (Class Diagrams)

| Symbol | Meaning |
|--------|---------|
| `+` | Public |
| `-` | Private |
| `#` | Protected |
| `~` | Package |

### Special States (State Diagrams)

| Symbol | Meaning |
|--------|---------|
| `[*]` | Start state |
| `[*] -> State` | Transition from start |
| `State -> [*]` | Transition to end |

---

*Document generated from GraphiteDL source code analysis.*
*See `/packages/core/src/` for lexer, parser, and AST definitions.*
