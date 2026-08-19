function HealthReport({ report }) {
  if (!report) {
    return null;
  }

  return (
    <section className="health-report" aria-labelledby="health-report-title">
      <div className="report-heading">
        <div className="report-icon">+</div>
        <div>
          <p className="report-eyebrow">Preliminary summary</p>
          <h2 id="health-report-title">Your screening report</h2>
        </div>
      </div>

      <div className="report-summary">
        <span>Questions answered</span>
        <strong>{report.questionCount}</strong>
      </div>

      <p className="report-copy">{report.summary}</p>

      {report.responses.length > 0 && (
        <div className="report-responses">
          <h3>Recorded responses</h3>
          <ol>
            {report.responses.map((response, index) => (
              <li key={`${response}-${index}`}>{response}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="report-recommendation">
        <strong>Next step</strong>
        <p>{report.recommendation}</p>
      </div>

      <p className="report-disclaimer">{report.disclaimer}</p>
    </section>
  );
}

export default HealthReport;
