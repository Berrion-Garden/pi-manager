# Dependency Graph

## Execution Order

```
1. Milestone 1 (no dependencies)
   Activates existing hello_controller.js by adding data-controller="hello" to the root page.
   Single milestone — no inter-milestone dependencies.
```

## Rationale
Single-milestone plan. The hello Stimulus controller already exists and is registered via auto-loading (`eagerLoadControllersFrom`). The only change is adding a `data-controller="hello"` attribute to an element in the root view — this is a one-file change with no upstream or downstream dependencies.
