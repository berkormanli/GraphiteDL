# Network Diagram Examples

Network diagrams show infrastructure topology and connections.

## Simple Network

Basic three-tier architecture.

```
net {
  node internet "Internet"
  node fw "Firewall"
  node switch "Core Switch"
  
  node web1 "Web Server 1"
  node web2 "Web Server 2"
  node db "Database Server"
  
  internet -> fw
  fw -> switch
  switch -> web1
  switch -> web2
  switch -> db
}
```

## Data Center Topology

Multi-tier with redundancy.

```
net {
  node internet "Internet"
  node fw1 "Firewall 1"
  node fw2 "Firewall 2"
  node lb "Load Balancer"
  
  node core1 "Core Switch 1"
  node core2 "Core Switch 2"
  
  node acc1 "Access Switch 1"
  node acc2 "Access Switch 2"
  
  node srv1 "App Server 1"
  node srv2 "App Server 2"
  node srv3 "App Server 3"
  node srv4 "App Server 4"
  
  node db1 "DB Primary"
  node db2 "DB Replica"
  
  internet -> fw1
  internet -> fw2
  fw1 -> lb
  fw2 -> lb
  lb -> core1
  lb -> core2
  
  core1 -> acc1
  core2 -> acc2
  acc1 -> srv1
  acc1 -> srv2
  acc2 -> srv3
  acc2 -> srv4
  
  core1 -> db1
  core2 -> db2
}
```

## Cloud Architecture (AWS Style)

Cloud infrastructure with icons.

```
net {
  node internet "Internet" [icon: "cloud", fill: "#e0f0ff"]
  
  boundary dmz "DMZ" {
    node alb "Application LB" [icon: "aws.elb", fill: "#ffe0e0"]
    node waf "WAF" [icon: "aws.waf", fill: "#ffe0e0"]
  }
  
  boundary app "Application Tier" {
    node asg1 "ASG 1" [icon: "aws.asg", fill: "#e0ffe0"]
    node asg2 "ASG 2" [icon: "aws.asg", fill: "#e0ffe0"]
  }
  
  boundary data "Data Tier" {
    node rds "RDS Cluster" [icon: "aws.rds", fill: "#e0e0ff"]
    node cache "ElastiCache" [icon: "aws.elasticache", fill: "#ffffe0"]
  }
  
  internet -> waf
  waf -> alb
  alb -> asg1
  alb -> asg2
  asg1 -> rds
  asg2 -> rds
  asg1 -> cache
  asg2 -> cache
}
```

## Microservices Architecture

Service mesh with API gateway.

```
net {
  node users "Users"
  node gateway "API Gateway"
  
  boundary services "Services" {
    node auth "Auth Service"
    node user "User Service"
    node product "Product Service"
    node order "Order Service"
    node payment "Payment Service"
    node notif "Notification Service"
  }
  
  boundary infra "Infrastructure" {
    node mq "Message Queue"
    node cache "Redis Cache"
    node db "Database"
  }
  
  users -> gateway : HTTPS
  gateway -> auth
  gateway -> user
  gateway -> product
  gateway -> order
  
  order -> payment
  order -> notif : async
  notif -> mq
  
  auth -> cache
  user -> db
  product -> db
  order -> db
}
```

## Branch Office

Corporate network with VPN.

```
net {
  node hq "HQ Network"
  node vpn "VPN Tunnel"
  
  boundary branch "Branch Office" {
    node router "Branch Router"
    node switch "LAN Switch"
    
    node pc1 "PC 1"
    node pc2 "PC 2"
    node printer "Printer"
    node ap "WiFi AP"
  }
  
  hq -> vpn
  vpn -> router
  router -> switch
  switch -> pc1
  switch -> pc2
  switch -> printer
  switch -> ap
}
```

## Container Infrastructure

Kubernetes cluster architecture.

```
net {
  node lb "Load Balancer"
  
  boundary k8s "Kubernetes Cluster" {
    boundary master "Control Plane" {
      node api "API Server"
      node etcd "etcd"
      node ctrl "Controller"
      node sched "Scheduler"
    }
    
    boundary workers "Worker Nodes" {
      node w1 "Worker 1"
      node w2 "Worker 2"
      node w3 "Worker 3"
    }
  }
  
  node storage "Storage" [icon: "storage"]
  
  lb -> api
  api -> etcd
  api -> ctrl
  api -> sched
  
  sched -> w1
  sched -> w2
  sched -> w3
  
  w1 -> storage
  w2 -> storage
  w3 -> storage
}
```

## Icon Types

Available network icons:

```
net {
  node router "Router" [icon: "net.router"]
  node switch "Switch" [icon: "net.switch"]
  node firewall "Firewall" [icon: "net.firewall"]
  node server "Server" [icon: "net.server"]
  node db "Database" [icon: "net.db"]
  node cloud "Cloud" [icon: "cloud"]
  node desktop "Desktop" [icon: "desktop"]
  node laptop "Laptop" [icon: "laptop"]
  node mobile "Mobile" [icon: "mobile"]
  node wifi "WiFi AP" [icon: "net.wifi"]
}
```
