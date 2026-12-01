# Sorting a list in Python

*Exported from ChatGPT on 2026-01-01. Source: https://chatgpt.com/c/test-0001*

Coverage: Page messages only, history may be incomplete.

---

## You

How do I sort a list of dicts by "age" in Python?
I want #1 speed and \$5 worth of clarity.

---

## ChatGPT

Use `sorted` with a **key** function. See the [notes](https://chatgpt.com/docs/example) and *snake_case* names like `my_list`.

#### Example

```python
people = [{"name": "Ann", "age": 31}, {"name": "Bo", "age": 25}]
print(sorted(people, key=lambda p: p["age"]))
```

- Stable sort
  - keeps equal items in order
- Returns a new list

3. Third step

   with a second paragraph

4. Fourth step

| Method | In place |
| --- | --- |
| `sorted` | No \| never |
| `list.sort` | Yes |

Inline maths $n \log n$ is the cost.

$$
E = mc^2
$$

> Premature optimisation is the root of all evil.

---

Bad link: click and \[image: chart\] and [Image: diagram](https://chatgpt.com/img/1.png)

---

## You

Thanks\!

---

## ChatGPT

You are welcome.
