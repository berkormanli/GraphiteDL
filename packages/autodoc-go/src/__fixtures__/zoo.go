package zoo

// Speaker makes noise.
type Speaker interface {
	Speak() string
}

func (d *Dog) Bark(volume int) error { return nil }

// Animal is the base type.
type Animal struct {
	Species string
	age     int
}

func (a Animal) Move() {}

type Dog struct {
	Animal
	Name   string
	breed  string
	Friends []*Dog
	keeper *Keeper
}

func (d *Dog) Speak() string { return "woof" }

func (d Dog) getBreed() (string, bool) { return d.breed, true }

type Keeper struct {
	Animals map[string]Animal
}
