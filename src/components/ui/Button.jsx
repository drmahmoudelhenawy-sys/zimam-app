import React from 'react';
import { clsx } from 'clsx';

export const Button = ({ children, variant = 'primary', className, ...props }) => {
    return (
        <button 
            className={clsx(
                variant === 'primary' && 'btn-primary',
                variant === 'secondary' && 'btn-secondary',
                variant === 'ghost' && 'bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl transition-colors',
                variant === 'danger' && 'bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-500/30 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95 flex items-center justify-center gap-2',
                className
            )} 
            {...props}
        >
            {children}
        </button>
    );
};
