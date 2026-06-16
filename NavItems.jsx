import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FaChevronDown, FaChevronRight } from "react-icons/fa";
import ActiveSubMenu from "./ActiveSubMenu";
import { useSelector } from "react-redux";

const NavItems = ({ isMobile = false, closeModal }) => {
  const { data } = useSelector((state) => state.siteData);
  const { collections } = useSelector((state) => state.metaData);
  const [activeSubMenu, setActiveSubMenu] = useState(null);
  const navRef = useRef(null);
  const location = useLocation();

  const homePage = data?.navigationLinks?.find((page) => page?.label?.toLowerCase() === 'home');
  const otherPages = data?.navigationLinks?.filter((page) => page?.label?.toLowerCase() !== 'home' && page?.label?.toLowerCase() !== 'collections');

  const slugify = (value) => value?.toString().toLowerCase().replace(/\s+/g, '-');

  const renderNavBox = (item, isCollection = false) => {
    const name = item?.label || item?.name || "";
    const path = isCollection ? `/collections/${slugify(name)}` : item.path;
    const hasSubmenu = isCollection ? item.allCategories : item.categories;
    const isActive = path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
    
    const buttonStyle = isMobile
      ? 'w-full rounded-3xl border border-slate-200 bg-white px-4 py-4 text-left text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50'
      : `${isActive ? 'bg-emerald-500 text-white shadow-sm border-emerald-500' : 'bg-white text-slate-700 hover:bg-slate-100'} inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-3 text-sm font-semibold transition duration-200`;

    if (isMobile && hasSubmenu) {
      return (
        <button
          type="button"
          key={name}
          className={`${buttonStyle} flex items-center justify-between`}
          onClick={() => setActiveSubMenu(item)}
        >
          <span>{name}</span>
          <FaChevronRight className="h-4 w-4 text-slate-500" />
        </button>
      );
    }

    return (
      <div key={name} className={`relative group ${isMobile ? 'w-full' : 'flex-shrink-0'}`} onMouseLeave={() => !isMobile && setActiveSubMenu(null)}>
        <Link
          to={path}
          onClick={closeModal}
          className={buttonStyle}
          onMouseEnter={() => !isMobile && hasSubmenu && setActiveSubMenu(item)}
        >
          <span>{name}</span>
          {hasSubmenu && !isMobile && (
            <span className="hidden lg:inline-flex text-xs text-slate-500 group-hover:text-white transition">
              <FaChevronDown />
            </span>
          )}
        </Link>

        {!isMobile && activeSubMenu?.name === name && hasSubmenu && (
          <ActiveSubMenu data={activeSubMenu} closeModal={() => setActiveSubMenu(null)} />
        )}
      </div>
    );
  };

  if (isMobile && activeSubMenu) {
    return (
      <div className="flex h-full flex-col gap-4 px-0 py-4">
        <ActiveSubMenu data={activeSubMenu} closeModal={closeModal} backModal={() => setActiveSubMenu(null)} />
      </div>
    );
  }

  return (
    <div ref={navRef} className={isMobile ? 'flex flex-col gap-3 px-2 py-2' : 'hidden lg:flex w-full flex-wrap items-center gap-2 overflow-x-auto px-2 py-2 scrollbar-hide'}>
      {homePage && renderNavBox(homePage)}
      {collections?.length > 0 && collections?.map((col) => renderNavBox(col, true))}
      {otherPages?.map((page) => renderNavBox(page))}
    </div>
  );
};

export default NavItems;