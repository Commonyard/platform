# Test street

**This folder is temporary.** It will be removed once the test is done: real projects such as Paris get their own repository, created by the platform.

A small 3D street with 12 plots. Each plot is one task: add a building. It exists to test the way work leaves Commonyard and comes back, not to be a real project.

## Try it

You need a paid Claude plan and a GitHub account connected to Claude.

**Way A: straight from this repository**

[Open Claude with the task](https://claude.ai/code?repositories=Commonyard/platform&prompt=Read%20test-street%2FTASK.md%20and%20do%20the%20task.%20Pick%20any%20free%20plot.), then press Send.

**Way B: from your own copy**

1. [Make your copy (a fork)](https://github.com/Commonyard/platform/fork).
2. Open this address, with `YOUR-NAME` replaced by your GitHub name:
   `https://claude.ai/code?repositories=YOUR-NAME/platform&prompt=Read%20test-street%2FTASK.md%20and%20do%20the%20task.%20Pick%20any%20free%20plot.`
3. Press Send. When Claude is done, open the pull request towards `Commonyard/platform`.

We expect A to fail for people who cannot write to this repository. The test is there to find out.

## See the street

```
cd test-street
npm install
npm start
```

Then open http://localhost:4173.

## What we want to learn

| Question | Result |
| --- | --- |
| Does the link open Claude with the task filled in? | |
| Does way A bring the work back from someone without write access? | |
| Does way B? How many clicks does it take? | |
| Do the checks run on the pull request? | |
| How long did it take, and how much of the person's plan did it use? | |
