# State Diagram Examples

State diagrams show the lifecycle of an object with states and transitions.

## Simple State Machine

Basic two-state model.

```
state {
  [*] -> Idle
  Idle -> Running : start
  Running -> Idle : stop
  Idle -> [*]
}
```

## Order Processing

Order lifecycle from creation to completion.

```
state {
  [*] -> Created
  Created -> Pending : submit
  Pending -> Processing : begin
  Processing -> Shipped : send
  Shipped -> Delivered : receive
  Delivered -> [*]
  
  Processing -> Cancelled : cancel
  Pending -> Cancelled : cancel
  Created -> Cancelled : cancel
  Shipped -> Returned : return
  Returned -> Refunded : refund
}
```

## User Session

User login session lifecycle.

```
state {
  [*] -> LoggedOut
  LoggedOut -> Authenticating : login
  Authenticating -> Authenticated : success
  Authenticating -> LoggedOut : fail
  Authenticated -> Active : start
  Active -> Idle : timeout
  Idle -> Active : activity
  Active -> LoggingOut : logout
  LoggingOut -> LoggedOut : complete
}
```

## Nested States

Hierarchical state with substates.

```
state {
  [*] -> Disconnected
  
  Disconnected {
    Initializing -> Ready
    Ready -> Error : fail
    Error -> Initializing : retry
  }
  
  Disconnected -> Connected : connect
  Connected -> Disconnected : disconnect
  
  Connected {
    Idle -> Transferring
    Transferring -> Idle : complete
    Transferring -> Transferring : continue
  }
}
```

## Traffic Light

Classic traffic signal state machine.

```
state {
  [*] -> Red
  
  Red -> Green : timer
  Green -> Yellow : timer
  Yellow -> Red : timer
  
  state Green {
    Normal
    PedestrianCrossing -> Normal : pedestrianDone
  }
}
```

## Error Handling

State machine with error recovery.

```
state {
  [*] -> Ready
  Ready -> Processing : execute
  Processing -> Success : complete
  Processing -> Retrying : retry
  Retrying -> Success : succeed
  Retrying -> Failed : maxRetriesExceeded
  Failed -> Ready : reset
  Success -> [*]
}
```
