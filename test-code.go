package main

import "fmt"

type Animal struct {
	Species string
	age     int
}

func (a Animal) Move() {
	fmt.Println("Moving...")
}

type Dog struct {
	Animal
	Name   string
	breed  string
}

func (d *Dog) Bark(volume int) {
	fmt.Printf("Woof! %d\n", volume)
}

func (d *Dog) getBreed() string {
	return d.breed
}

type Cat struct {
	Animal
}

func (c Cat) Meow() {
	fmt.Println("Meow")
}
