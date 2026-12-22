# What comes next

Run `node docs/next/serve.cjs` from the SpudCode checkout. Open
[the deck](http://127.0.0.1:4186/) and use the arrow keys or the contents
menu. The deck uses the local Vue and USWDS assets. It requires no API key,
Docker worker or running model.

- [Kiosk example](http://127.0.0.1:4186/#4) uses localStorage for sample
  data. Reset demo clears only its own key.
- [SmallCode audit](http://127.0.0.1:4186/#8) covers the current agent path.
- [Workflow](http://127.0.0.1:4186/#10) and [Git options](http://127.0.0.1:4186/#11)
  have clickable comparisons.

The proposal follows sprint 6. The example illustrates the intended
behavior. It is separate from the future vanilla JavaScript benchmark.
Do not include this demonstration source in agent inputs.

With Edge installed and playwright-core available externally, run
`node docs/next/check.cjs` for a browser check with a temporary origin.
