export const STATUSES = ['Saved', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}
