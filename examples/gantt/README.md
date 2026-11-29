# Gantt Chart Examples

Gantt charts show project timelines with tasks and milestones.

## Simple Project Plan

Basic tasks with durations.

```
gantt {
  task design "Design Phase" [start: 0, duration: 5]
  task develop "Development" [start: 5, duration: 15]
  task test "Testing" [start: 20, duration: 5]
  task deploy "Deployment" [start: 25, duration: 2]
}
```

## With Dependencies

Tasks that depend on previous tasks.

```
gantt {
  task requirements "Requirements Gathering" [start: 0, duration: 3]
  task design "System Design" [start: 3, duration: 4, dependsOn: requirements]
  task ui "UI Design" [start: 7, duration: 3, dependsOn: design]
  task backend "Backend Dev" [start: 7, duration: 10, dependsOn: design]
  task testing "Integration Testing" [start: 17, duration: 4, dependsOn: backend, ui]
  task deploy "Deploy to Prod" [start: 21, duration: 2, dependsOn: testing]
  
  milestone launch "Go Live" : 23
}
```

## Software Release

Real-world release timeline.

```
gantt {
  task planning "Sprint Planning" [start: 0, duration: 1]
  task sprint1 "Sprint 1" [start: 1, duration: 10, dependsOn: planning]
  task sprint2 "Sprint 2" [start: 11, duration: 10, dependsOn: sprint1]
  task sprint3 "Sprint 3" [start: 21, duration: 10, dependsOn: sprint2]
  
  task qa "QA Testing" [start: 31, duration: 5, dependsOn: sprint3]
  task docs "Documentation" [start: 31, duration: 5, dependsOn: sprint3]
  
  task uat "UAT" [start: 36, duration: 3, dependsOn: qa]
  task training "User Training" [start: 36, duration: 3, dependsOn: docs]
  
  task release "Production Release" [start: 39, duration: 1, dependsOn: uat, training]
  
  milestone goLive "Go Live" : 40
}
```

## Marketing Campaign

Project plan with campaign milestones.

```
gantt {
  task research "Market Research" [start: 0, duration: 5]
  task content "Content Creation" [start: 5, duration: 10, dependsOn: research]
  task design "Design Assets" [start: 15, duration: 5, dependsOn: research]
  task dev "Landing Page Dev" [start: 20, duration: 5, dependsOn: content]
  
  task qa "QA & Testing" [start: 25, duration: 3, dependsOn: dev, design]
  
  milestone launch "Campaign Launch" : 28
}
```

## With Multiple Tracks

Different work streams running in parallel.

```
gantt {
  task frontend "Frontend" [start: 0, duration: 20]
  task backend "Backend" [start: 0, duration: 15]
  task infra "Infrastructure" [start: 0, duration: 10]
  task security "Security Audit" [start: 15, duration: 5, dependsOn: infra]
  task testing "E2E Testing" [start: 20, duration: 5, dependsOn: frontend, backend]
  
  milestone release "Release Candidate" : 25
}
```
