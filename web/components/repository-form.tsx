import type { FormEventHandler } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  loading: boolean;
  error: string;
};

export function RepositoryForm({ value, onChange, onSubmit, loading, error }: Props) {
  return (
    <form className="repository-form" onSubmit={onSubmit}>
      <label className="visually-hidden" htmlFor="repository-url">GitHub repository</label>
      <div className="repository-input">
        <input
          id="repository-url"
          type="url"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://github.com/owner/repo"
          disabled={loading}
        />
        <button type="submit" disabled={loading || !value.trim()}>
          {loading ? "Analyzing…" : "Analyze"}
        </button>
      </div>
      {!value.trim() && !loading && <span className="form-hint">Enter a public GitHub repository link.</span>}
      {error && <span className="form-error" role="alert">{error}</span>}
    </form>
  );
}
