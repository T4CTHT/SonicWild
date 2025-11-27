import { ReactNode } from "react";

interface StatusCardProps {
  title: string;
  children: ReactNode;
  className?: string;
}

const StatusCard = ({ title, children, className = "" }: StatusCardProps) => {
  return (
    <div className={`card-professional ${className}`}>
      <h3 className="text-lg font-semibold mb-4 text-foreground">{title}</h3>
      <div className="space-y-3">
        {children}
      </div>
    </div>
  );
};

export default StatusCard;