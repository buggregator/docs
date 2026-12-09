---
llms: "optional"
llms_description: "Contributing guide: issue labels (for contributors, c:easy/c:medium/c:difficult), project repositories (Server, Frontend, Trap, Documentation, Site, PHPStorm Plugin). Benefits of contributing to open source."
---

# Contributing to Buggregator

We're excited to invite you to contribute to the project! Your involvement is crucial, whether it's reporting bugs,
suggesting new features, or any other form of contribution. To get started,
simply [create an issue](https://github.com/buggregator/server/issues) or submit a pull request on our GitHub
repository.

In our repository, we categorize issues that are open for community contribution using
the [`for contributors`](https://github.com/buggregator/server/issues?q=is%3Aissue+is%3Aopen+label%3A%22for+contributors%22)
label. This makes it easier for you to find ways to participate.

Additionally, we use labels such as `c:easy`, `c:medium`, and `c:difficult` to indicate the complexity level of issues,
helping you choose tasks that match your skill level.

## Benefits

Contributing to open source projects offers a wealth of benefits, particularly for junior developers.

**Here's why you should consider getting involved:**

1. **Learning Through Practical Experience:** Open source projects provide a platform to work with new technologies and
   frameworks that you might not encounter in your regular job. It's a fantastic way to broaden your technical horizons.
2. **Building a Professional Network:** By participating in open source, you connect with a global community of
   developers. This network is invaluable for exchanging knowledge, learning from others' experiences, and sharing your
   own insights.
3. **Enhancing Your Résumé:** Contributions to open source are often highly regarded by employers. They showcase your
   proactive nature, technical skills, and ability to collaborate effectively in a team.
4. **Gaining Insight into Best Practices:** Engaging with open source projects exposes you to code reviews and feedback
   from various developers. This experience is crucial for understanding diverse coding styles and improving your own
   coding practices.
5. **Making a Real-World Impact:** Your contributions can significantly influence the project and its users. The
   satisfaction of seeing your code being used and appreciated by others is incredibly rewarding.

**Help us enhance Buggregator and make a real difference!**

**We appreciate any contributions to help make Buggregator better!**

## Report a bug

Open an issue in [buggregator/server](https://github.com/buggregator/server/issues). Three things help us find the
cause fast:

1. **The version.** Open `http://127.0.0.1:8000/api/version`, or run `buggregator --version`.
2. **The server log.** Buggregator writes its log to the terminal it runs in (standard output). Copy the lines
   around the error.
   - Binary: the terminal where `buggregator` runs.
   - Docker: `docker logs <container>`, e.g. `docker logs buggregator`.
   - Docker Compose: `docker compose logs buggregator`, where `buggregator` is the service name.
3. **For a problem in the UI:** the errors in the browser console (developer tools, tab **Console**).

Add what you sent (SDK and its version) and what you expected to see.

## Repositories

There are the following repositories in the Buggregator project:

1. [Server](https://github.com/buggregator/server). Manages and sends events to the client. It also serves as a REST API
   endpoint for event requests.
2. [Frontend](https://github.com/buggregator/frontend). Allows clients to view incoming events like variable dumps.
3. [Trap](https://github.com/buggregator/trap). A lightweight alternative to the full Buggregator server, designed for
   local debugging.
4. [Documentation](https://github.com/buggregator/docs). Contains all the documentation for the Buggregator project.
5. [Site](https://github.com/buggregator/buggregator.dev). The official website for Buggregator.
6. [PHPStorm Plugin](https://github.com/buggregator/phpstorm-plugin). A plugin for PHPStorm that integrates with
   Buggregator.