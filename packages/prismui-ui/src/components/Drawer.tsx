/**
 * @file Drawer
 * @description
 * @author fex
 */

import React from 'react';
import Transition, {
  ENTERED,
  ENTERING,
  EXITING,
  EXITED
} from 'react-transition-group/Transition';
import Portal from 'react-overlays/Portal';
import {Icon} from './icons';
import {current, addModal, removeModal} from './ModalManager';
import {
  ClassNamesFn,
  getThemeScope,
  getStableClassName,
  getStableClassSelector,
  themeable
} from 'prismui-core';
import type {ThemeScope} from 'prismui-core';
import {noop, autobind, getScrollbarWidth, setReactRef} from 'prismui-core';
import {getScopedContainerWithFullscreen} from './Modal';

type DrawerPosition = 'top' | 'right' | 'bottom' | 'left';

export interface DrawerProps {
  className?: string;
  bodyClassName?: string;
  size: any;
  overlay: boolean;
  onHide: (e: any) => void;
  closeOnEsc?: boolean;
  container: any;
  show?: boolean;
  showCloseButton?: boolean;
  width?: number | string;
  height?: number | string;
  position: DrawerPosition;
  disabled?: boolean;
  closeOnOutside?: boolean;
  classPrefix: string;
  resizable?: boolean;
  classnames: ClassNamesFn;
  children?: React.ReactNode | Array<React.ReactNode>;
  onExited?: () => void;
  onEntered?: () => void;
  drawerClassName?: string;
  drawerMaskClassName?: string;
  contentDomRef?: React.Ref<HTMLDivElement>;
  mobileUI?: boolean;
  onDragging?: (value: boolean) => void;
  theme?: string;
}

export interface DrawerState {}

const fadeStyles: {
  [propName: string]: string;
} = {
  [ENTERING]: 'in',
  [ENTERED]: 'in'
};

export class Drawer extends React.Component<DrawerProps, DrawerState> {
  static defaultProps: Pick<
    DrawerProps,
    'container' | 'position' | 'size' | 'overlay' | 'showCloseButton'
  > = {
    container: document.body,
    position: 'left',
    size: 'md',
    showCloseButton: true,
    overlay: true
  };

  modalDom: HTMLElement;
  modalNodeRef: React.MutableRefObject<HTMLDivElement | null> = {current: null};
  isRootClosed = false;
  portalThemeScope?: ThemeScope;
  resizer = React.createRef<HTMLDivElement>();
  contentDom: HTMLDivElement | null = null;
  resizeCoord: number = 0;
  enteredTimer?: ReturnType<typeof setTimeout>;

  componentDidMount() {
    if (this.props.show) {
      this.handleEntered();
    }
  }

  componentDidUpdate(prevProps: DrawerProps) {
    this.syncPortalThemeScope();
    if (prevProps.contentDomRef !== this.props.contentDomRef) {
      setReactRef(prevProps.contentDomRef, null);
      setReactRef(this.props.contentDomRef, this.contentDom);
    }

    // jest 里面没有触发 entered 导致后续的逻辑错误，
    // 所以直接 300 ms 后触发
    if (
      typeof jest !== 'undefined' &&
      prevProps.show !== this.props.show &&
      this.props.show
    ) {
      clearTimeout(this.enteredTimer);
      this.enteredTimer = setTimeout(() => {
        this.enteredTimer = undefined;
        if (this.props.show) this.handleEntered();
      }, 300);
    }
  }

  componentWillUnmount() {
    clearTimeout(this.enteredTimer);
    if (this.props.show) {
      this.handleExited();
    }
  }

  setContentRef = (ref: HTMLDivElement | null) => {
    this.contentDom = ref;
    setReactRef(this.props.contentDomRef, ref);
  };

  handleEnter = () => {
    document.body.classList.add(`is-modalOpened`);
    if (
      window.innerWidth - document.documentElement.clientWidth > 0 ||
      document.body.scrollHeight > document.body.clientHeight
    ) {
      const scrollbarWidth = getScrollbarWidth();
      if (scrollbarWidth) {
        document.body.style.width = `calc(100% - ${scrollbarWidth}px)`;
      }
    }
  };

  handleEntered = () => {
    const onEntered = this.props.onEntered;

    document.body.addEventListener(
      'mousedown',
      this.handleRootMouseDownCapture,
      true
    );
    document.body.addEventListener(
      'mouseup',
      this.handleRootMouseUpCapture,
      true
    );
    document.body.addEventListener('mouseup', this.handleRootMouseUp);

    onEntered && onEntered();
  };
  handleExited = () => {
    const onExited = this.props.onExited;
    document.activeElement && (document.activeElement as HTMLElement)?.blur?.();

    document.body.removeEventListener('mouseup', this.handleRootMouseUp);
    document.body.removeEventListener(
      'mouseup',
      this.handleRootMouseUpCapture,
      true
    );
    document.body.removeEventListener(
      'mousedown',
      this.handleRootMouseDownCapture,
      true
    );

    onExited && onExited();
    setTimeout(() => {
      if (!document.querySelector('.prismui-dialog-widget')) {
        document.body.classList.remove(`is-modalOpened`);
        document.body.style.width = '';
      }
    }, 200);
  };

  syncPortalThemeScope() {
    getScopedContainerWithFullscreen(
      this.props.container,
      getThemeScope(this.props.theme),
      scope => (this.portalThemeScope = scope)
    )();
    const scope = this.portalThemeScope;
    if (this.modalDom && scope) {
      this.modalDom.setAttribute(scope.attribute, scope.value);
    }
  }

  modalRef = (ref: any) => {
    this.modalNodeRef.current = ref;
    this.modalDom = ref;
    if (ref) {
      this.syncPortalThemeScope();
      addModal(this);
      (ref as HTMLElement).classList.add(
        getStableClassName(this.props.classnames, `Modal--${current()}th`)
      );
    } else {
      removeModal(this);
    }
  };

  @autobind
  handleRootMouseDownCapture(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const {closeOnOutside, classnames: cx, mobileUI} = this.props;
    const isLeftButton =
      (e.button === 1 && window.event !== null) || e.button === 0;

    this.isRootClosed = !!(
      isLeftButton &&
      closeOnOutside &&
      target &&
      this.modalDom &&
      ((!mobileUI &&
        !this.modalDom.contains(target) &&
        !target.closest('[role=dialog]')) ||
        (target.matches(getStableClassSelector(cx, 'Drawer-overlay')) &&
          target.parentElement === this.modalDom))
    ); // 干脆过滤掉来自弹框里面的点击
  }

  @autobind
  handleRootMouseUpCapture(e: MouseEvent) {
    // mousedown 的时候不在弹窗里面，则不需要判断了
    if (!this.isRootClosed) {
      return;
    }

    // 再判断 mouseup 的时候是不是在弹窗里面
    this.handleRootMouseDownCapture(e);
  }

  @autobind
  handleRootMouseUp(e: MouseEvent) {
    const {onHide} = this.props;

    this.isRootClosed && !e.defaultPrevented && onHide(e);
  }

  getDrawerStyle() {
    const {width, height, position} = this.props;
    const offsetStyle: {
      width?: number | string;
      height?: number | string;
    } = {};
    if ((position === 'left' || position === 'right') && width !== undefined) {
      offsetStyle.width = width;
    } else if (
      (position === 'top' || position === 'bottom') &&
      height !== undefined
    ) {
      offsetStyle.height = height;
    }
    return offsetStyle;
  }

  @autobind
  resizeMouseDown(e: React.MouseEvent<any>) {
    const {position, onDragging} = this.props;
    onDragging && onDragging(true);
    const drawer = this.contentDom;
    const resizer = this.resizer.current;

    if (!drawer || !resizer) {
      return;
    }

    const drawerWidth = getComputedStyle(drawer).width as string;
    const drawerHeight = getComputedStyle(drawer).height as string;

    this.resizeCoord =
      (position === 'left' &&
        e.clientX -
          resizer.offsetWidth -
          parseInt(drawerWidth.substring(0, drawerWidth.length - 2))) ||
      (position === 'right' &&
        document.body.offsetWidth -
          e.clientX -
          resizer.offsetWidth -
          parseInt(drawerWidth.substring(0, drawerWidth.length - 2))) ||
      (position === 'top' &&
        e.clientY -
          resizer.offsetHeight -
          parseInt(drawerHeight.substring(0, drawerHeight.length - 2))) ||
      (position === 'bottom' &&
        document.body.offsetHeight -
          e.clientY -
          resizer.offsetHeight -
          parseInt(drawerHeight.substring(0, drawerHeight.length - 2))) ||
      0;

    document.body.addEventListener('mousemove', this.bindResize);
    document.body.addEventListener('mouseup', this.removeResize);
  }

  @autobind
  bindResize(e: any) {
    const {position} = this.props;
    const maxWH = 'calc(100% - 50px)';
    const drawer = this.contentDom;
    if (!drawer) {
      return;
    }

    const drawerStyle = drawer.style;
    let wh =
      (position === 'left' && e.clientX) ||
      (position === 'right' && document.body.offsetWidth - e.clientX) ||
      (position === 'top' && e.clientY) ||
      (position === 'bottom' && document.body.offsetHeight - e.clientY) ||
      0;
    wh = wh - this.resizeCoord + 'px';

    if (position === 'left' || position === 'right') {
      drawerStyle.maxWidth = maxWH;
      drawerStyle.width = wh;
    }

    if (position === 'top' || position === 'bottom') {
      drawerStyle.maxHeight = maxWH;
      drawerStyle.height = wh;
    }
  }

  @autobind
  removeResize() {
    const {onDragging} = this.props;
    onDragging && onDragging(false);
    document.body.removeEventListener('mousemove', this.bindResize);
    document.body.removeEventListener('mouseup', this.removeResize);
  }

  renderResizeCtrl() {
    const {classnames: cx} = this.props;

    return (
      <div
        className={cx('Drawer-resizeCtrl')}
        ref={this.resizer}
        onMouseDown={this.resizeMouseDown}
      >
        <div className={cx('Drawer-resizeIcon')}>···</div>
      </div>
    );
  }

  render() {
    const {
      classnames: cx,
      className,
      children,
      container,
      show,
      showCloseButton,
      position,
      size,
      onHide,
      disabled,
      overlay,
      bodyClassName,
      resizable,
      drawerClassName,
      drawerMaskClassName
    } = this.props;

    const bodyStyle = this.getDrawerStyle();
    const triggerScope = getThemeScope(this.props.theme);
    const scopedContainer = getScopedContainerWithFullscreen(
      container,
      triggerScope,
      scope => (this.portalThemeScope = scope)
    );

    return (
      <Portal container={scopedContainer}>
        <Transition
          nodeRef={this.modalNodeRef}
          mountOnEnter
          unmountOnExit
          appear
          in={show}
          timeout={500}
          onEnter={this.handleEnter}
          onExited={this.handleExited}
          onEntered={this.handleEntered}
        >
          {(status: string) => {
            if (status === ENTERING) {
              // force reflow
              // 由于从 mount 进来到加上 in 这个 class 估计是时间太短，上次的样式还没应用进去，所以这里强制reflow一把。
              // 否则看不到动画。
              this.contentDom?.offsetWidth;
            }

            return (
              <div
                ref={this.modalRef}
                role="dialog"
                className={cx(
                  ':prismui-dialog-widget',
                  'Drawer',
                  {
                    [`Drawer--${position}`]: position,
                    [`Drawer--${size}`]: size,
                    'Drawer--noOverlay': !overlay
                  },
                  className
                )}
                // onClick={this.handleWidgetClick} // 其实不需要插件，直接写逻辑吧
              >
                {overlay ? (
                  <div
                    className={cx(
                      'Drawer-overlay',
                      fadeStyles[status],
                      drawerMaskClassName
                    )}
                  />
                ) : null}
                <div
                  ref={this.setContentRef}
                  style={bodyStyle}
                  className={cx(
                    'Drawer-content',
                    bodyClassName,
                    fadeStyles[status],
                    drawerClassName
                  )}
                >
                  {show && showCloseButton ? (
                    <a
                      onClick={disabled ? undefined : onHide}
                      className={cx('Drawer-close')}
                    >
                      <Icon
                        icon="close"
                        className="icon"
                        iconContent="Drawer-close"
                      />
                    </a>
                  ) : null}
                  {status === EXITED ? null : children}
                  {resizable ? this.renderResizeCtrl() : null}
                </div>
              </div>
            );
          }}
        </Transition>
      </Portal>
    );
  }
}

export default themeable(Drawer);
