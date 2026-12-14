export function ContactPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-14">
      <div className="font-mono text-xs text-[#10E59A]">CONTACT</div>
      <h1 className="text-3xl font-semibold tracking-tight text-white">Get in touch</h1>
      <p className="text-sm leading-relaxed text-neutral-400">
        Built by <span className="text-white">Abhishek Mishra</span> (Final Year Engineering — AI
        &amp; Data Science). Reach out for Data Science, Machine Learning Engineering, or project
        collaborations.
      </p>

      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 text-sm">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-neutral-400">Role Focus</span>
          <span className="text-white">Data Science &amp; Causal ML</span>
        </div>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-neutral-400">Email</span>
          <a
            href="mailto:exxo.work@gmail.com"
            className="font-mono text-neutral-200 underline underline-offset-4 hover:text-white"
          >
            exxo.work@gmail.com
          </a>
        </div>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <span className="text-neutral-400">GitHub</span>
          <a
            href="https://github.com/AbhishekMishra711"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-neutral-200 underline underline-offset-4 hover:text-white"
          >
            github.com/abhishekmishra711
          </a>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-400">LinkedIn</span>
          <a
            href="https://www.linkedin.com/in/abhishek-mishra-5a5b872b5/"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-neutral-200 underline underline-offset-4 hover:text-white"
          >
            linkedin.com/in/abhishek-mishra-5a5b872b5
          </a>
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-14">
      <div className="font-mono text-xs text-[#10E59A]">PRIVACY POLICY</div>
      <h1 className="text-3xl font-semibold tracking-tight text-white">
        Data &amp; Privacy Notice
      </h1>
      <div className="space-y-4 text-sm leading-relaxed text-neutral-400">
        <p>
          This application is a portfolio decision-science demo powered by the public 2008 Kevin
          Hillstrom MineThatData E-Mail Analytics dataset (64,000 anonymized retail experiment
          records).
        </p>
        <p>
          No personal identifying information (names, emails, addresses, or payment credentials) is
          collected or stored. Inputs entered into the Customer Checker are evaluated in memory for
          real-time prediction only.
        </p>
        <p>
          Saved budget plans are stored solely in the configured MongoDB database for session
          continuity.
        </p>
      </div>
    </div>
  );
}

export function NotFoundPage({ onGoHome }) {
  return (
    <div className="mx-auto max-w-xl py-24 text-center space-y-5">
      <div className="font-mono text-xs text-neutral-500">404</div>
      <h1 className="text-4xl font-semibold tracking-tight text-white">Page not found</h1>
      <p className="text-sm text-neutral-400">
        The route you requested does not exist in this application.
      </p>
      <div className="pt-2">
        <button
          onClick={onGoHome}
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-neutral-200"
        >
          Back to Overview
        </button>
      </div>
    </div>
  );
}
