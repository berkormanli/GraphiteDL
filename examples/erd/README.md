# ERD (Entity-Relationship Diagram) Examples

ERDs show data models with entities, attributes, and relationships.

## Simple ERD

Basic entities with primary keys.

```
erd {
  Users {
    pk id: integer
    email: string
    name: string
    created_at: timestamp
  }
  
  Posts {
    pk id: integer
    title: string
    content: text
    author_id: integer
    created_at: timestamp
  }
  
  Users ||--o{ Posts : "authored"
}
```

## Blog Schema

Complete blog system with many-to-many relationships.

```
erd {
  Users {
    pk id: integer
    username: string
    email: string
  }
  
  Posts {
    pk id: integer
    title: string
    content: text
    author_id: integer
  }
  
  Comments {
    pk id: integer
    body: text
    post_id: integer
    author_id: integer
  }
  
  Categories {
    pk id: integer
    name: string
  }
  
  PostCategories {
    post_id: integer
    category_id: integer
  }
  
  Users ||--o{ Posts : "writes"
  Users ||--o{ Comments : "writes"
  Posts ||--o{ Comments : "has"
  Posts }o--o{ Categories : "tagged"
}
```

## E-commerce Schema

Shopping system with orders and products.

```
erd {
  Customers {
    pk id: integer
    name: string
    email: string
    address: string
  }
  
  Products {
    pk id: integer
    name: string
    price: decimal
    stock: integer
  }
  
  Orders {
    pk id: integer
    customer_id: integer
    status: string
    created_at: timestamp
  }
  
  OrderItems {
    pk id: integer
    order_id: integer
    product_id: integer
    quantity: integer
    price: decimal
  }
  
  Customers ||--o{ Orders : "places"
  Orders ||--o{ OrderItems : "contains"
  Products ||--o{ OrderItems : "included in"
}
```

## Library System

Books, authors, and borrowers.

```
erd {
  Authors {
    pk id: integer
    name: string
    bio: text
  }
  
  Books {
    pk id: integer
    title: string
    isbn: string
    published_year: integer
    author_id: integer
  }
  
  Borrowers {
    pk id: integer
    name: string
    email: string
    member_since: date
  }
  
  Loans {
    pk id: integer
    book_id: integer
    borrower_id: integer
    borrowed_date: date
    returned_date: date
  }
  
  Authors ||--o{ Books : "wrote"
  Books ||--o{ Loans : "borrowed"
  Borrowers ||--o{ Loans : "has"
}
```

## Cardinality Symbols

Understanding the relationship notation:

```
erd {
  A {
    pk id: integer
  }
  
  B {
    pk id: integer
  }
  
  A ||--|| B : "one-to-one"
  A ||--o{ B : "one-to-many"
  A o{--|| B : "many-to-one"
  A }o--o{ B : "many-to-many"
}
```
