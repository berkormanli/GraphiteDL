# C4 Model Examples

C4 model is for software architecture documentation at different levels of abstraction.

## Context Level (Level 1)

Highest level showing the entire system.

```
c4 {
  person customer "Customer" [description: "User of the banking system"]
  
  system banking "Banking System" [description: "Core banking platform"]
  
  system core "Legacy Core" [description: "Mainframe banking system"]
  system email "Email System" [description: "Sends notifications"]
  
  customer -> banking : "Uses"
  banking -> core : "Integrates with"
  banking -> email : "Sends notifications via"
}
```

## Container Level (Level 2)

Shows the main components and technologies.

```
c4 {
  person user "Customer" [description: "Online banking user"]
  
  boundary web "Web Tier" {
    container webapp "Single Page App" [technology: "React 18", description: "Customer interface"]
    container api "REST API" [technology: "Node.js/Express", description: "Business logic"]
  }
  
  boundary backend "Backend Services" {
    container account "Account Service" [technology: "Java/Spring", description: "Account management"]
    container payment "Payment Service" [technology: "Python/Flask", description: "Payment processing"]
  }
  
  container db "Database" [technology: "PostgreSQL", description: "Primary datastore"]
  
  user -> webapp : "Uses"
  webapp -> api : "Calls"
  api -> account : "HTTP"
  api -> payment : "HTTP"
  account -> db : "Reads/Writes"
  payment -> db : "Reads/Writes"
}
```

## Component Level (Level 3)

Shows individual components within a container.

```
c4 {
  container api "REST API"
  
  boundary account "Account Module" {
    component auth "Auth Controller" [technology: "Spring MVC"]
    component user "User Service" [technology: "Spring Service"]
    component session "Session Manager" [technology: "Redis"]
  }
  
  component db "Database" [technology: "PostgreSQL"]
  
  auth -> user : uses
  user -> session : uses
  user -> db : queries
}
```

## Boundary with Internal Containers

Grouping related containers.

```
c4 {
  person customer "Customer"
  
  boundary frontend "Customer Portal" {
    container web "Web App" [technology: "React"]
    container mobile "Mobile App" [technology: "React Native"]
  }
  
  boundary backend "Backend Services" {
    container gateway "API Gateway" [technology: "Kong"]
    container user "User Service"
    container order "Order Service"
    container payment "Payment Service"
  }
  
  customer -> web : uses
  customer -> mobile : uses
  web -> gateway : calls
  mobile -> gateway : calls
  gateway -> user : routes
  gateway -> order : routes
  gateway -> payment : routes
}
```

## System Context

External systems integration.

```
c4 {
  person customer "Customer"
  
  system banking "Banking System"
  
  boundary external "Third Party" {
    system kyc "KYC Provider" [description: "Identity verification"]
    system email "Email Service" [description: "SendGrid"]
    system sms "SMS Service" [description: "Twilio"]
  }
  
  customer -> banking : registers
  banking -> kyc : verifies identity
  banking -> email : sends verification
  banking -> sms : sends OTP
}
```
