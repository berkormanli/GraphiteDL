# Timeline Examples

Timelines place events (points in time) and periods (spans) on a time axis. Event cards sit
above the axis; period bars sit below it. When there are no periods, cards alternate above and below.

## Product Launch

Dates are written as `"YYYY-MM-DD"` or `"YYYY-MM"` strings.

```
timeline {
  period build "Build" [start: "2024-02-01", end: "2024-04-30"]
  period beta "Beta" [start: "2024-05-01", duration: 6w]
  event kickoff "Kickoff" : "2024-02-01"
  event launch "Launch" [at: "2024-06-17", description: "General availability"]
}
```

## History

Years can be written as bare numbers. A timeline that uses only numbers gets a numeric axis.

```
timeline {
  event moon "Moon landing" : 1969
  event web "World Wide Web" : 1991
  event phone "First iPhone" : 2007
  period space "Space race" [start: 1955, end: 1975]
}
```

## Sprints

Plain numbers work for anything that counts: sprints, weeks, versions.

```
timeline {
  period s1 "Sprint 1" [start: 1, end: 3]
  period s2 "Sprint 2" [start: 3, end: 5]
  event demo "Demo day" [at: 5, fill: "#e15759"]
}
```
