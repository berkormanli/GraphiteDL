class Animal:
    species: str = "Unknown"
    
    def make_sound(self):
        pass

class Dog(Animal):
    name: str
    _breed: str
    
    def __init__(self, name: str, breed: str):
        self.name = name
        self._breed = breed
        
    def bark(self, volume: int):
        print("Woof!")

class Cat(Animal):
    def meow(self):
        print("Meow")
