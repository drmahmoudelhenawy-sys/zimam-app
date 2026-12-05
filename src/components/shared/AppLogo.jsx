import React from 'react';
import { clsx } from 'clsx';
import logoColor from '../../assets/logo-color.png';
import logoWhite from '../../assets/logo-white.png';

const AppLogo = ({ className, alt = 'Zimam', variant = 'auto' }) => {
    if (variant === 'color') {
        return <img src={logoColor} alt={alt} className={className} />;
    }

    if (variant === 'white') {
        return <img src={logoWhite} alt={alt} className={className} />;
    }

    return (
        <>
            <img src={logoColor} alt={alt} className={clsx(className, 'dark:hidden')} />
            <img src={logoWhite} alt={alt} className={clsx(className, 'hidden dark:block')} />
        </>
    );
};

export { logoColor, logoWhite };
export default AppLogo;
