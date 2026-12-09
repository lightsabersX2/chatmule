# Fix a regex

*Exported from Claude on 2026-01-01. Source: https://claude.ai/chat/test-0001*

Coverage: Page messages only, history may be incomplete.

---

## You

Why does ^a.\*b\$ match too much?

---

## Claude

The dot-star is **greedy**. Try this:

```javascript
const re = /^a.*?b$/;
console.log(re.test("aXb"));
```

1. Use a lazy quantifier.
2. Or anchor harder.

```text
plain block
```

---

## You

Great, and in maths?

---

## Claude

The cost is $O(n)$.
