# novels

Put each novel in its own folder here. Nothing in this folder except this file is saved to Git.

```
novels/
  my-novel/
    raw/
      001.txt      the Chinese chapter you paste in
    english/       made by translate.mjs
    glossary.json  made by translate.mjs; edit names and genders here
```

Run from the novel-test folder:

```
node --env-file=.env translate.mjs my-novel 001
```
