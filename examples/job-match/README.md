# Match job openings to a resume

Asks a local model which requirements in each job description a resume shows, then sorts the list. Everything here is invented. Keep your own files outside this repository.

Run `npm run setup` once and start a local model, then try the sample from the repository root.

```sh
node examples/job-match/match.cjs examples/job-match/jobs.csv --about examples/job-match/resume.txt
```

For a real list, use an XLSX or CSV file and a plain text resume. Filter first, because each row takes a while.

```sh
node examples/job-match/match.cjs jobs.xlsx --about resume.txt --where "Location=Springfield" --limit 20
```

The script sorts rows by shared words and sends the best ones to the model, one at a time. It writes `jobs.matches.csv` beside your file. Open that in **Home → Read long spreadsheet rows**. If you stop it, run the same command to continue. Finished answers are kept in `jobs.matches.jsonl`. Delete both files when you are done with confidential data.

It connects only to `127.0.0.1` and refuses any other address. A requirement counts as shown only if the quoted words are in the resume. The model still misses things, so use the result to decide what to read first. If your organization has AI rules, check whether they cover local models.

## Use it to compare small models

The `Expected` column in [jobs.csv](jobs.csv) says GOOD, PARTIAL or BAD. The model never sees it. A useful model puts both GOOD jobs first and all three BAD jobs last. These eight are easy, so passing is a minimum. See [one CPU result](../../bench/results/local-cpu.md).
