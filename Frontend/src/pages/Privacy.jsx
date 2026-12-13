export default function Privacy() {
  return (
    <div className="container page">
      <h1>Privacy</h1>
      <p>Ceylon Cost of Living is an unofficial student project.</p>

      <h2>What this site collects</h2>
      <p>
        You can browse the data without an account. The site does not set cookies or use analytics. If you log in, a
        sign-in token and your email address are kept in your browser until you log out or close the tab.
      </p>
      <p>
        Like most web servers, the server behind this site may record your IP address, the pages or data you request and
        the time, in its logs. These are used to run and protect the service.
      </p>

      <h2>Accounts</h2>
      <p>
        Accounts are for features still being built. An account stores an email address and a hashed
        password. IP addresses are also held briefly in memory to limit repeated sign-in attempts.
      </p>

      <h2>Contact</h2>
      <p>
        To ask what is held about you, or to have it deleted, contact the developer through{" "}
        <a href="https://github.com/ethandezilva882-svg">GitHub</a>.
      </p>
    </div>
  );
}
