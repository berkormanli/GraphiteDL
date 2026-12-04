# Git Graph Examples

Git graphs replay `commit`, `branch`, `checkout` and `merge` statements in order and draw the
result like `git log --graph`: one row per commit, one coloured lane per branch, branch names on
branch tips and tags next to the commits that carry them.

## Feature Branch

```
gitgraph {
  commit "Initial commit"
  branch feature
  commit "Add search"
  commit "Search filters"
  checkout main
  merge feature
}
```

## Git Flow

Branch names that contain `/` or `-` are quoted. Tags are written as properties.

```
gitgraph {
  commit
  branch develop
  branch "feature/payments"
  commit "Stripe client"
  checkout develop
  merge "feature/payments"
  checkout main
  merge develop [tag: "v2.0.0"]
}
```

## Hotfix From an Older Commit

`branch name [from: ref]` starts a branch at a commit id or another branch instead of the current commit.

```
gitgraph {
  commit v1 "Release 1.0" [tag: "v1.0"]
  commit "Start 2.0 work"
  branch hotfix [from: v1]
  commit "Patch crash"
  checkout main
  merge hotfix [tag: "v1.0.1"]
}
```

## A Different Main Branch

Start with `checkout <name>` to call the first branch something other than `main`.

```
gitgraph {
  checkout master
  commit
  commit
}
```
