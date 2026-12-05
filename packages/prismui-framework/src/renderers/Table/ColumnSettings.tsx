import React from 'react';
import Sortable from 'sortablejs';
import isEqual from 'lodash/isEqual';
import {
  ColumnSetting,
  IColumn,
  RendererProps,
  getStableClassSelector,
  createObject
} from 'prismui-core';
import {Button, Checkbox, Icon} from 'prismui-ui';

interface ColumnSettingsProps extends RendererProps {
  columns: IColumn[];
  draggable?: boolean;
  resizable?: boolean;
  maxFixedLeft?: number;
  maxFixedRight?: number;
  onClose: () => void;
  onConfirm: (columns: ColumnSetting[]) => void;
  onReset: () => void;
}

function createDraft(columns: IColumn[]) {
  return columns.map(column => ({
    id: column.id,
    label: column.label || column.name || '-',
    toggled: column.toggled,
    toggable: column.toggable,
    fixed:
      column.fixed === 'left' || column.fixed === 'right' ? column.fixed : '',
    width:
      column.width ||
      (typeof column.pristine.width === 'number' ? column.pristine.width : 0),
    minWidth: Math.max(30, column.minWidth),
    locked: column.locked
  }));
}

type DraftColumn = ReturnType<typeof createDraft>[number];

function normalizeColumns(columns: DraftColumn[]) {
  const movable = columns.filter(column => !column.locked);
  const left = movable.filter(column => column.fixed === 'left');
  const normal = movable.filter(column => !column.fixed);
  const right = movable.filter(column => column.fixed === 'right');
  const locked = columns.filter(column => column.locked);
  return [...left, ...normal, ...right, ...locked];
}

/** Column settings interaction adapted from Ouroboros EnhancedColumnToggler. */
export default class ColumnSettings extends React.Component<
  ColumnSettingsProps,
  {
    columns: DraftColumn[];
    submitting: boolean;
  }
> {
  private sourceColumns = createDraft(this.props.columns);
  state = {columns: normalizeColumns(this.sourceColumns), submitting: false};
  private sortable?: Sortable;
  private operation = 0;

  componentDidUpdate() {
    const columns = createDraft(this.props.columns);
    if (!isEqual(columns, this.sourceColumns)) {
      this.sourceColumns = columns;
      this.operation++;
      this.setState({columns: normalizeColumns(columns), submitting: false});
    }
  }

  componentWillUnmount() {
    this.operation++;
    this.sortable?.destroy();
    this.sortable = undefined;
  }

  listRef = (element: HTMLDivElement | null) => {
    this.sortable?.destroy();
    this.sortable = undefined;
    if (!element || this.props.draggable === false) {
      return;
    }
    this.sortable = new Sortable(element, {
      animation: 150,
      handle: getStableClassSelector(
        this.props.classnames,
        'EnhancedColumnToggler-drag-handle'
      ),
      draggable: '[data-column-id]',
      ghostClass: 'is-dragging',
      onMove: event => {
        const columns = this.state.columns;
        const dragged = columns.find(
          column => column.id === event.dragged.dataset.columnId
        );
        const related = columns.find(
          column => column.id === event.related.dataset.columnId
        );
        return (
          !!dragged &&
          !!related &&
          !this.state.submitting &&
          !dragged.locked &&
          !related.locked &&
          dragged.fixed === related.fixed
        );
      },
      onEnd: event => {
        const {oldIndex, newIndex, item} = event;
        if (
          oldIndex === undefined ||
          newIndex === undefined ||
          oldIndex === newIndex
        ) {
          return;
        }
        // Restore the DOM before React applies the new keyed order.
        element.removeChild(item);
        element.insertBefore(item, element.children[oldIndex] || null);
        this.moveColumn(oldIndex, newIndex);
      }
    });
  };

  moveColumn(oldIndex: number, newIndex: number) {
    const columns = [...this.state.columns];
    const source = columns[oldIndex];
    const target = columns[newIndex];
    if (
      this.state.submitting ||
      !source ||
      !target ||
      source.locked ||
      target.locked ||
      columns
        .slice(Math.min(oldIndex, newIndex), Math.max(oldIndex, newIndex) + 1)
        .some(column => column.locked) ||
      source.fixed !== target.fixed
    ) {
      return;
    }
    columns.splice(newIndex, 0, columns.splice(oldIndex, 1)[0]);
    this.setState({columns});
  }

  updateColumn(id: string, changes: Partial<DraftColumn>) {
    this.setState(({columns}) => ({
      columns: normalizeColumns(
        columns.map(column =>
          column.id === id ? {...column, ...changes} : column
        )
      )
    }));
  }

  canFix(column: DraftColumn, side: 'left' | 'right') {
    const limit =
      side === 'left'
        ? this.props.maxFixedLeft ?? 3
        : this.props.maxFixedRight ?? 3;
    return (
      !column.locked &&
      (column.fixed === side ||
        this.state.columns.filter(item => item.fixed === side).length < limit)
    );
  }

  handleReset = async () => {
    const operation = ++this.operation;
    const {env, translate: __} = this.props;
    if (env.confirm && !(await env.confirm(__('Table.resetColumnsConfirm')))) {
      return;
    }
    if (operation === this.operation) {
      this.props.onReset();
      this.props.onClose();
    }
  };

  handleConfirm = async () => {
    if (this.state.submitting) {
      return;
    }
    const operation = ++this.operation;
    const columns = this.state.columns.map(({id, fixed, toggled, width}) => ({
      id,
      fixed,
      toggled,
      width
    }));
    this.setState({submitting: true});
    try {
      const event = await this.props.dispatchEvent(
        'columnToggled',
        createObject(this.props.data, {
          columns: columns.map(setting => ({
            ...this.props.columns.find(column => column.id === setting.id)
              ?.pristine,
            ...setting
          }))
        })
      );
      if (operation !== this.operation) {
        return;
      }
      if (event?.prevented) {
        this.setState({submitting: false});
        return;
      }
      this.props.onConfirm(columns);
      this.props.onClose();
    } finally {
      if (operation === this.operation) {
        this.setState({submitting: false});
      }
    }
  };

  render() {
    const {
      classnames: cx,
      classPrefix: ns,
      translate: __,
      draggable = true,
      resizable,
      render
    } = this.props;
    const {columns, submitting} = this.state;
    const toggable = columns.filter(column => column.toggable);
    const allToggled =
      toggable.length > 0 && toggable.every(column => column.toggled);
    const someToggled = toggable.some(column => column.toggled);
    return (
      <div
        className={cx('EnhancedColumnToggler')}
        role="dialog"
        aria-label={__('Table.columnSettings')}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            this.props.onClose();
          }
        }}
      >
        <div className={cx('EnhancedColumnToggler-selectAll')}>
          <Checkbox
            size="sm"
            classPrefix={ns}
            checked={allToggled}
            partial={someToggled && !allToggled}
            disabled={submitting || !toggable.length}
            onChange={() =>
              this.setState({
                columns: columns.map(column =>
                  column.toggable ? {...column, toggled: !allToggled} : column
                )
              })
            }
          >
            {__('Select.checkAll')}
          </Checkbox>
        </div>
        <div className={cx('EnhancedColumnToggler-list')} ref={this.listRef}>
          {columns.map((column, index) => (
            <div
              key={column.id}
              data-column-id={column.id}
              className={cx('EnhancedColumnToggler-item')}
            >
              <Checkbox
                size="sm"
                classPrefix={ns}
                checked={column.toggled}
                disabled={submitting || !column.toggable}
                onChange={(toggled: boolean) =>
                  this.updateColumn(column.id, {toggled})
                }
              >
                <span className="sr-only">
                  {__('Table.toggleColumnVisibility', {label: column.label})}
                </span>
              </Checkbox>
              {draggable && (
                <button
                  type="button"
                  className={cx('EnhancedColumnToggler-drag-handle', {
                    'drag-handle--disabled': column.locked
                  })}
                  disabled={submitting || column.locked}
                  aria-label={__('Table.moveColumn', {label: column.label})}
                  title={__('Table.columnsSorting')}
                  onKeyDown={event => {
                    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                      event.preventDefault();
                      this.moveColumn(
                        index,
                        index + (event.key === 'ArrowUp' ? -1 : 1)
                      );
                    }
                  }}
                >
                  <Icon icon="vxe-drag-handle" className="icon" />
                </button>
              )}
              <span className={cx('EnhancedColumnToggler-label')}>
                {render('label', column.label)}
              </span>
              {resizable && (
                <input
                  type="number"
                  className={cx('EnhancedColumnToggler-width')}
                  aria-label={__('Table.columnWidth', {label: column.label})}
                  min={column.minWidth}
                  disabled={submitting}
                  placeholder="auto"
                  value={column.width || ''}
                  onChange={event => {
                    const width = event.currentTarget.valueAsNumber;
                    this.updateColumn(column.id, {
                      width: Number.isFinite(width) ? width : 0
                    });
                  }}
                  onBlur={() => {
                    if (column.width !== 0 && column.width < column.minWidth) {
                      this.updateColumn(column.id, {width: column.minWidth});
                    }
                  }}
                />
              )}
              <div className={cx('EnhancedColumnToggler-fixed')}>
                {(['left', 'right'] as const).map(side => (
                  <button
                    key={side}
                    type="button"
                    className={cx('EnhancedColumnToggler-fixedBtn', {
                      'is-active': column.fixed === side
                    })}
                    aria-label={__(
                      side === 'left'
                        ? 'Table.freezeLeft'
                        : 'Table.freezeRight',
                      {label: column.label}
                    )}
                    title={__(
                      column.fixed === side
                        ? 'Table.unfreeze'
                        : side === 'left'
                        ? 'Table.freezeLeft'
                        : 'Table.freezeRight',
                      {label: column.label}
                    )}
                    aria-pressed={column.fixed === side}
                    disabled={submitting || !this.canFix(column, side)}
                    onClick={() =>
                      this.updateColumn(column.id, {
                        fixed: column.fixed === side ? '' : side
                      })
                    }
                  >
                    <Icon
                      icon="fixed-left"
                      className="icon"
                      style={
                        side === 'right'
                          ? {transform: 'rotateY(180deg)'}
                          : undefined
                      }
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={cx('EnhancedColumnToggler-footer')}>
          <Button
            size="sm"
            level="default"
            className={cx('EnhancedColumnToggler-btn')}
            disabled={submitting}
            onClick={this.handleReset}
          >
            {__('Table.resetColumns')}
          </Button>
          <Button
            size="sm"
            level="default"
            className={cx('EnhancedColumnToggler-btn')}
            onClick={this.props.onClose}
          >
            {__('cancel')}
          </Button>
          <Button
            size="sm"
            level="primary"
            className={cx('EnhancedColumnToggler-btn')}
            disabled={submitting}
            onClick={this.handleConfirm}
          >
            {__('confirm')}
          </Button>
        </div>
      </div>
    );
  }
}
