import { h } from '../../components/ui.js';
import { InterestReport } from '../../components/admin/InterestReport.jsx';

export function AdminStats() {
  return h(InterestReport, { full: true });
}
