# Checking an archived session

Every work session with the assistant is saved as a log and put in the archive. When a session starts, a small square picture,
its **seal**, is drawn for it. The checker compares the picture, the log and a register.

The archive is in `HexSeal/trial/archive`. Each folder is one session: `seal.png` and the log, a `.jsonl` text file.

To check one, run this from the top folder of the project:

```
node HexSeal/reader.js HexSeal/trial/archive/<folder name> --home HexSeal/trial
```

The checker only reads. It prints a result in capital letters, what it means, what to do, and what it could and could not check.
