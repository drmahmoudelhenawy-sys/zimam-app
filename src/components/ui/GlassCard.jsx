import React from 'react';
import { clsx } from 'clsx';

export const GlassCard = ({ children, className, ...props }) => {
    return (
        <div className={clsx('glass-card p-6', className)} {...props}>
            {children}
        </div>
    );
};
