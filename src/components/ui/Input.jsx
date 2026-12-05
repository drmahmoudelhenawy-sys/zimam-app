import React from 'react';
import { clsx } from 'clsx';

export const Input = ({ label, className, containerClassName, ...props }) => {
    const { as, ...restProps } = props;
    const Component = as === 'textarea' ? 'textarea' : 'input';

    return (
        <div className={clsx('flex flex-col gap-1.5', containerClassName)}>
            {label && <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>}
            <Component
                className={clsx('glass-input text-slate-900 dark:text-white', className)}
                {...restProps}
            />
        </div>
    );
};

export const Select = ({ label, options, className, containerClassName, ...props }) => {
    return (
        <div className={clsx('flex flex-col gap-1.5', containerClassName)}>
            {label && <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>}
            <select 
                className={clsx('glass-input text-slate-900 dark:text-white bg-white/60 dark:bg-slate-900/50', className)}
                {...props}
            >
                {options.map((opt, i) => (
                    <option key={i} value={opt.value} className="bg-white dark:bg-slate-800">{opt.label}</option>
                ))}
            </select>
        </div>
    );
};
