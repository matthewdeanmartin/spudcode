# SpudCode components and USWDS review

Run `make storybook` or `npm run storybook`, then open [the gallery](http://127.0.0.1:6006/). Select a story, try its controls, inspect the usage example and open the Accessibility panel. The gallery runs on loopback and needs no model, Docker, project or user data.

The developer packages have their own [lockfile](../storybook/package-lock.json). The root shortcuts install that lock before running. After installation, `npm --prefix storybook run dev` and `npm --prefix storybook run check` reuse the local packages. The normal launcher and demo ship only the app assets.

Open [Inventory](http://127.0.0.1:6006/?path=/story/foundations-design-system--inventory) to find a real component and its example. [The component coverage guide](COMPONENT_COVERAGE.md) explains the twelve sprints, checks, visual baselines and exceptions.

## Which component fits?

| User need | Production component | Example in the gallery |
| --- | --- | --- |
| Take an action among related choices | `button` inside `.toolPanel` | Actions → Toolbar |
| Understand a failure or status | `feedback` | Feedback → Inline alerts |
| Name a session | `SpudUI.sessionTitle` | Actions → Session title |
| Decide whether to lose work | `SpudUI.decide` | Actions → Discard draft |
| Choose an export format | `modal` | Actions → Export options |
| Consult a long, optional reference | `disclosure` | Content → Accordion |
| Enter typed examples or change workflow | `functionFields` | Projects → Task and examples |
| Scan a long session | `density` | Projects → Transcript |

The [shared controls](../ui/components.js) and [project editor](../ui/new-project.js) run with the same vendored Vue, fonts, icons, compiled USWDS components and app CSS in the gallery and installed app. Browser Studio also uses the decision dialog without loading Vue. The native HTML dialog provides modal behavior. Vue manages accordion state. This avoids loading a second JavaScript controller for the same element.

## Expandos

[USWDS accordion guidance](https://designsystem.digital.gov/components/accordion/) recommends them when people need a small part of a large reference or space is limited. Each hidden section costs a decision and a click. Show short material directly. Use headings for content most users need.

SpudCode limits disclosures to **three per screen**, including nested ones. This local limit in [AGENTS.md](../AGENTS.md) is a ceiling. The starter source qualifies because it is optional and can be long. Expected outputs, validation errors and primary actions stay visible. Use one Compact / Show all control for the entire transcript. A list of files or messages should never require opening one accordion per item.

Each disclosure uses a button across its heading, a meaningful name, a unique target, synchronized expanded and hidden states, and space around the contents. Check focus, Space and Enter after rendering multiple copies. Use the appropriate heading level for the surrounding page.

## Findings and changes

| Finding | Resolution |
| --- | --- |
| Blocking browser popups interrupted session naming and discard, profile deletion, demo reset and Studio draft replacement. The walkthrough recorder had to fake a prompt. | Short, named dialogs have a specific action and Cancel. Destructive confirmations start on Cancel. Naming starts in the title field. The recorder fills the real field. |
| Eliza and demo reset used browser alerts on failure. Other screens had inconsistent custom error paragraphs. | Shared [USWDS alerts](https://designsystem.digital.gov/components/alert/) keep failure details at the task. Urgent errors use alert semantics and ordinary updates use polite status. |
| Artifact export, license text and the Studio picker lacked accessible dialog names. | Each has an accessible name. The short decision dialog references its heading and supporting text. |
| The workspace skip link came after site navigation. The demo model screen lacked a main landmark. | A focusable skip link comes first in the shell. Each route has a main target. Workspace activation focuses the task when available. |
| Starter, workspace, revision and replay sections used separate disclosure markup. | Shared accordions follow the upstream heading and button structure. Native details can be accessible, but these screens now use the same control. |
| Text fields used a select class or referenced an input component absent from the CSS build. | The selected USWDS build includes input, alert, modal and accordion styles and their local assets. |

## Follow-up work

- **Field errors.** The project example editor reports the row and column in a shared error. Associate errors with the exact input using aria-invalid and aria-describedby and focus the first invalid field after a failed save. Keep the same behavior in JSON mode. See [text input guidance](https://designsystem.digital.gov/components/text-input/).
- **Dense dialogs.** Session management combines import, a list of sessions and transcript links. X-ray can contain a full transcript. Test a dedicated page for long sessions against the current flow. [USWDS modal guidance](https://designsystem.digital.gov/components/modal/) favors short, focused interactions.
- **Control consistency.** Startup and Studio share app tokens and selected USWDS styles. Analytics uses shared action, selection and table controls. Review the remaining local typography, standalone DOM controls and chart colors in Foundations → Exceptions.
- **Manual review.** Check screen-reader announcements, magnification, forced colors and focus in a long session on target devices. The automated checks below cannot establish conformance on their own.

## Reproduce the review

Run `make design-check` with root dependencies installed to reproduce both CI interface checks. The steps below can also run separately.

1. Run `make storybook-check` or `npm run storybook:check` with Chrome installed. Set `BROWSER_CHANNEL=msedge` to use Edge. This builds the static gallery and checks each story with Playwright and axe. It also exercises title submission, Escape, focus return, accordion behavior, form validation and transcript density.
2. With the regular root app dependencies and gallery packages installed, run `npm --prefix storybook run audit:app`. It starts isolated fixtures for 13 installed routes and six demo routes, checks the landing states with axe and counts disclosures. It never uses your project library or a live provider.
3. Run `npm test` and the browser checks for the affected journeys. See [the recorder](../scripts/demos/README.md) for updating walkthroughs.

For a new control, add a story that imports the real helper, shows the usage and links to USWDS guidance. Include a failure or empty state where relevant. Use the [repository skill](../.agents/skills/spudcode-uswds/SKILL.md) during review.

## Upstream source

The [vendor notes](../ui/vendor/uswds/README.md) pin USWDS 3.14.0. Compare [accordion](https://github.com/uswds/uswds/tree/5775d507a62a81bfa28015746bcdce17bd083f8a/packages/usa-accordion/src), [alert](https://github.com/uswds/uswds/tree/5775d507a62a81bfa28015746bcdce17bd083f8a/packages/usa-alert/src) and [modal](https://github.com/uswds/uswds/tree/5775d507a62a81bfa28015746bcdce17bd083f8a/packages/usa-modal/src) templates with the Vue and HTML implementations. Only a CSS refresh needs the sibling checkout in `../uswds`. Edit [the Sass entry](../ui/uswds.scss), run `node scripts/build-uswds.cjs` and check the [asset list](../src/spud/ui-assets.js) before testing both the local and Pages builds.
