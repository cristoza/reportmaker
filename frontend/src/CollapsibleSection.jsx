import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export default function CollapsibleSection({ 
  title, 
  children, 
  defaultOpen = false, 
  icon = null,
  badgeCount = null 
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={`collapsible ${isOpen ? 'collapsible--open' : ''}`}>
      <button 
        type="button"
        className="collapsible__header" 
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <div className="collapsible__title-wrap">
          <span className="collapsible__icon">
            {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
          </span>
          {icon && <span className="collapsible__title-icon">{icon}</span>}
          <h3 className="collapsible__title">{title}</h3>
        </div>
        {badgeCount !== null && badgeCount > 0 && (
           <span className="collapsible__badge">{badgeCount}</span>
        )}
      </button>
      {isOpen && (
        <div className="collapsible__body">
          {children}
        </div>
      )}
    </div>
  );
}
