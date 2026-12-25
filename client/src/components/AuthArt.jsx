import { Bookmark, Send, MessagesSquare, Trophy } from 'lucide-react';

export default function AuthArt() {
  return (
    <aside className="art" aria-hidden="true">
      <h2>
        From first save
        <br />
        to <em>signed offer.</em>
      </h2>
      <div className="trail">
        {[Bookmark, Send, MessagesSquare, Trophy].map((Icon, i) => (
          <div key={i}>
            <Icon size={25} />
            {['Saved', 'Applied', 'Interview', 'Offer'][i]}
          </div>
        ))}
      </div>
    </aside>
  );
}
