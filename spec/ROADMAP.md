# SpudCode roadmap

The [design principles](../Design.md) say what belongs here. Older plans are in [archive](archive/README.md) and are not instructions.

## Now · Read a spreadsheet nobody can read

The first job is a long list, such as job openings, with too many columns and pages of text in one cell. Assume the file cannot leave the computer.

1. **Row reader.** Shipped without a model. Shows one row at a time with readable text, search, location filter, word matching, and decisions that survive a download and reopen. **Done when** it has been used on a real list.
2. **Ask a small model about each row.** The [job-match example](../examples/job-match/README.md) is the trial. It stays out of the app until its shortlist beats a person skimming at least 20 real rows.

## Next · Ask the same question of every row

If the trial works, build a general version in the app. Keep the `127.0.0.1` restriction, the time estimate and the ability to continue after a restart. A user picks a text column, asks for a few named fields and gets new columns with a quoted source for each answer. Possible jobs include sorting comments into categories, pulling dates and amounts out of notes and turning free text into a fixed form. Start from a job someone has.

## Then · Shorter path to a finished tool

- Lead Home with the job. Keep benchmarks and analytics available for people who want them.
- Choose sample file, describe the result, confirm examples, download the tool.
- Pick whole files or edits by model in new projects too, as the Gallery does. Small models did better with [whole files](../bench/results/local-cpu.md). Stronger models use fewer tokens with edits.

## Not planned

- Docker, host commands, terminal projects or server-side frameworks
- Tools that archive, move or delete files on the computer
- Searching or refactoring large repositories
- More model comparisons without a decision that depends on them
