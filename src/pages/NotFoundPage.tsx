import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="section">
      <div className="container empty-state">
        <span className="empty-icon" aria-hidden="true">
          <Compass size={30} />
        </span>
        <p className="section-kicker">404</p>
        <h1>页面不存在</h1>
        <p>你访问的页面可能已被移动或删除。可以回到首页，或前往号台市场继续浏览。</p>
        <div className="empty-actions">
          <Link to="/" className="btn btn-primary">
            <ArrowLeft size={16} aria-hidden="true" />
            返回首页
          </Link>
          <Link to="/market" className="btn btn-ghost">
            浏览号台市场
          </Link>
        </div>
      </div>
    </section>
  );
}
