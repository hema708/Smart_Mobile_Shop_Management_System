import React from 'react';
import { Outlet } from 'react-router-dom';

const Content = ({ sidebarCollapsed }) => {
  return (
    <main className="flex-1 pb-20 bg-gray-50 min-h-screen overflow-auto">
      <div className={`transition-all duration-300 rounded ease-in-out `}>
        <Outlet />
      </div>
    </main>
  );
};

export default Content; 