import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const MotionDiv = motion.div;

export const Modal = ({ isOpen, onClose, title, children, maxWidth = 'max-w-lg' }) => {
    // Portal to body: the layout content column is `relative z-10`, which traps any
    // fixed overlay inside it and lets the sidebar (z-50) paint over modals on desktop.
    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div data-modal-root className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-hidden">
                    {/* Backdrop */}
                    <MotionDiv 
                        initial={{ opacity: 0 }} 
                        animate={{ opacity: 1 }} 
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md"
                    />
                    
                    {/* Sheet / Dialog */}
                    <MotionDiv 
                        initial={{ y: '100%', opacity: 0.5 }} 
                        animate={{ y: 0, opacity: 1 }} 
                        exit={{ y: '100%', opacity: 0 }}
                        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                        className={`w-full ${maxWidth} max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col relative z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-t sm:border border-slate-200/80 dark:border-white/10 rounded-t-[32px] sm:rounded-3xl shadow-2xl shadow-black/40`}
                    >
                        {/* Mobile Drag Indicator */}
                        <div className="pt-3 pb-1 flex justify-center sm:hidden">
                            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700/80" />
                        </div>

                        {/* Header */}
                        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
                            <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white tracking-tight">{title}</h2>
                            <button 
                                onClick={onClose} 
                                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors bg-slate-100/80 dark:bg-white/5 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 active:scale-90"
                                aria-label="إغلاق"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Scrollable Content */}
                        <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain no-scrollbar">
                            {children}
                        </div>
                    </MotionDiv>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};


