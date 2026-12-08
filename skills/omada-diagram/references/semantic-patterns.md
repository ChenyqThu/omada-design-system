# Semantic patterns

Choose behavior first, then the nearest visual type.

| Pattern | Trigger | Primitive | Budget | Nearest type |
|---|---|---|---:|---|
| Fan-in queue | many producers, one bottleneck | inbound rails + queue + service | 10 | data-flow |
| Repeated stage slots | the same operation repeats | numbered stations on a rail | 8 | process |
| Unstructured transformation | raw inputs become normalized output | source field → transform → product | 10 | data-flow |
| Paired policy trace | allow/deny or happy/failure path | paired lanes with shared checkpoints | 12 | sequence |
| Secure paved road | approved path through controls | central route + guardrails | 12 | architecture |
| Governance catalog | owners, policies, assets | matrix plus ownership callouts | 24 | dp-security-matrix |
| Compensating layers | defense in depth | stacked protections around an asset | 8 | layers |

Patterns describe semantics, not a new visual type. Use dashed `var(--brand)` only for feedback/write-back paths. Static fallback must communicate the whole story without motion.
