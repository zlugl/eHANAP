import React from 'react';

interface MobileDeviceShellProps {
  children: React.ReactNode;
}

export const MobileDeviceShell: React.FC<MobileDeviceShellProps> = ({ children }) => {
  return <div className="relative min-h-app-shell [overflow-x:clip]">{children}</div>;
};
