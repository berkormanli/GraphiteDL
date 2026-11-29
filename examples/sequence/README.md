# Sequence Diagram Examples

Sequence diagrams show interactions between actors and systems over time.

## Simple Sequence

Basic request-response between two actors.

```
sequence {
  client "Client"
  server "Server"
  
  client -> server : "Request"
  server --> client : "Response"
}
```

## Authentication Flow

Shows a complete login flow with service calls.

```
sequence {
  user "User"
  web "Web App"
  auth "Auth Service"
  db "Database"
  
  user -> web : "Login"
  activate web
  
  web -> auth : "Validate credentials"
  activate auth
  
  auth -> db : "Find user"
  activate db
  
  db <-- auth : "User record"
  deactivate db
  
  auth <-- web : "JWT Token"
  deactivate auth
  
  web <-- user : "Logged in"
  deactivate web
}
```

## Async Processing

Messages that don't wait for response.

```
sequence {
  producer "Producer"
  queue "Message Queue"
  worker1 "Worker 1"
  worker2 "Worker 2"
  
  producer -> queue : "Send task"
  queue --o producer : "Acknowledged"
  
  queue -> worker1 : "Task A"
  queue -> worker2 : "Task B"
  
  worker1 --o queue : "Done"
  worker2 --o queue : "Done"
}
```

## Loop and Conditional

Shows repeated actions and branches.

```
sequence {
  client "Client"
  service "Service"
  
  loop "For each item"
    client -> service : "Process item"
    service --> client : "Item processed"
  end
}
```

## Self-Call

An actor calling itself.

```
sequence {
  user "User"
  calculator "Calculator"
  
  user -> calculator : "Calculate"
  activate calculator
  
  calculator -> calculator : "Validate input"
  calculator -> calculator : "Compute result"
  calculator -> calculator : "Format output"
  
  calculator --> user : "Result"
  deactivate calculator
}
```

## Return Values

Showing return values with dashed arrows.

```
sequence {
  caller "Caller"
  service "Service"
  db "Database"
  
  caller -> service : "Find user"
  activate service
  
  service -> db : "SELECT * FROM users"
  activate db
  
  db <-- service : "Result set"
  deactivate db
  
  service <-- caller : "User object"
  deactivate service
}
```
