from typing import Optional, Protocol


class Speaker(Protocol):
    def speak(self) -> str: ...


class Animal:
    """Base animal."""
    species: str
    legs = 4

    def __init__(self, name: str, age: int = 0):
        self.name = name
        self._age = age

    def make_sound(self) -> Optional[str]:
        return None

    def __repr__(self) -> str:
        return self.name


class Keeper:
    def __init__(self, favourite: "Animal"):
        self.favourite: Animal = favourite


class Dog(Animal, Speaker):
    def __init__(self, name: str, breed: str):
        super().__init__(name)
        self.__breed = breed

    def speak(self) -> str:
        return "woof"

    async def fetch(self, *items: str, **opts) -> list[str]:
        return list(items)

    @property
    def breed(self) -> str:
        return self.__breed

    @staticmethod
    def kinds() -> list[str]:
        return []
