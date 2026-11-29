# Class Diagram Examples

Class diagrams show object-oriented structure with classes, interfaces, and relationships.

## Simple Class

Basic class with attributes and methods.

```
class {
  class User {
    - id: integer
    - email: string
    - name: string
    + getName(): string
    + login(username, password): boolean
  }
}
```

## Class with Inheritance

Showing inheritance hierarchy.

```
class {
  class Animal {
    - name: string
    + speak(): string
  }
  
  class Dog {
    - breed: string
    + speak(): string
  }
  
  class Cat {
    - indoor: boolean
    + speak(): string
  }
  
  Dog --|> Animal
  Cat --|> Animal
}
```

## Relationships

Different types of class relationships.

```
class {
  class Person {
    - name: string
  }
  
  class Address {
    - street: string
    - city: string
  }
  
  class Company {
    - name: string
  }
  
  class Employee {
    - title: string
  }
  
  // Composition
  Employee *-- Person : works for
  // Aggregation
  Company o-- Person : employs
  // Association
  Person --> Address : lives at
}
```

## Interface

Class implementing an interface.

```
class {
  interface Drawable {
    + draw(): void
    + getBounds(): Rectangle
  }
  
  class Circle {
    - x: number
    - y: number
    - radius: number
    + draw(): void
    + getBounds(): Rectangle
  }
  
  class Rectangle {
    - x: number
    - y: number
    - width: number
    - height: number
    + draw(): void
    + getBounds(): Rectangle
  }
  
  Circle ..|> Drawable
  Rectangle ..|> Drawable
}
```

## Full Model

Complete business application model.

```
class {
  class User {
    - id: integer
    - username: string
    - email: string
    - createdAt: Date
    + login(): boolean
    + logout(): void
    + updateProfile(data): boolean
  }
  
  class Order {
    - id: integer
    - status: string
    - total: decimal
    + calculateTotal(): decimal
    + addItem(item): void
    + removeItem(item): void
  }
  
  class OrderItem {
    - quantity: integer
    - price: decimal
    + getSubtotal(): decimal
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
    - method: string
    - amount: decimal
    - status: string
    + process(): boolean
    + refund(): boolean
  }
  
  User ||--o{ Order : "places"
  Order ||--o{ OrderItem : "contains"
  Product ||--o{ OrderItem : "ordered in"
  Order ||--|| Payment : "paid by"
}
```

## Visibility Symbols

Understanding UML visibility markers:

```
class {
  class Demo {
    + publicMethod()    // Public
    - privateMethod()   // Private
    # protectedMethod() // Protected
    ~ packageMethod()   // Package (default)
  }
}
```
