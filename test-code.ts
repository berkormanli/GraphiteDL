class Animal {
  private age: number = 0;
  public name: string = "unnamed";
  
  protected sleep(): void {
    console.log("sleeping...");
  }
}

class Dog extends Animal {
  public breed: string = "mutt";
  
  public bark(): void {
    console.log("woof!");
  }
}
