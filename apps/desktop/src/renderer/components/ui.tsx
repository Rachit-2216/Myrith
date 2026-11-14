import {
  useId,
  useState,
  useRef,
  useLayoutEffect,
  type ReactNode,
  type ReactElement,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
} from "react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
  Tooltip as AriaTooltip,
  TooltipTrigger,
  Focusable,
  MenuTrigger,
  Menu as AriaMenu,
  MenuItem,
  Popover as AriaPopover,
  DialogTrigger,
} from "react-aria-components";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";

export const cx = (...classes: (string | false | undefined)[]) =>
  classes.filter(Boolean).join(" ");
export function Button({
  children,
  variant = "secondary",
  className,
  busy,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx("button", `button-${variant}`, className)}
    >
      {busy && <LoaderCircle className="spin" size={15} />}
      {children}
    </button>
  );
}
export function IconButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Button
      {...props}
      aria-label={label}
      title={label}
      className={cx("icon-button", props.className)}
    >
      {children}
    </Button>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "positive" | "warning" | "negative" | "accent";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function StatusBadge({
  children,
  tone = "neutral",
}: Parameters<typeof Badge>[0]) {
  return (
    <Badge tone={tone}>
      <span className="status-dot" aria-hidden="true" />
      {children}
    </Badge>
  );
}
export function SurfacePanel({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...props} className={cx("panel", className)}>
      {children}
    </section>
  );
}
export const Card = SurfacePanel;
export function Divider() {
  return <hr className="divider" />;
}
export const Separator = Divider;
export function ScrollArea({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cx("scroll-area", className)}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
export function Tooltip({
  children,
  label,
}: {
  children: ReactElement<React.DOMAttributes<HTMLElement>>;
  label: string;
}) {
  return (
    <TooltipTrigger delay={300}>
      <Focusable>
        {children as ReactElement<React.DOMAttributes<HTMLElement>, string>}
      </Focusable>
      <AriaTooltip className="tooltip" placement="right">
        {label}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("skeleton", className)} aria-hidden="true" />;
}
export function EmptyState({
  title = "Nothing to show yet",
  description,
  action,
}: {
  title?: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-symbol" aria-hidden="true">
        ◈
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function ErrorState({
  title = "This view could not open",
  description,
  action,
}: Parameters<typeof EmptyState>[0]) {
  return (
    <div role="alert" className="error-state">
      <AlertCircle size={20} />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function LoadingState({
  label = "Opening workspace…",
}: {
  label?: string;
}) {
  return (
    <div role="status" className="loading-state">
      <LoaderCircle size={20} className="spin" />
      <span>{label}</span>
      <Skeleton />
      <Skeleton />
    </div>
  );
}
export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function PageHeader({
  title,
  eyebrow,
  description,
  action,
}: {
  title: string;
  eyebrow?: string | undefined;
  description: string;
  action?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Runs when the lazy page actually mounts, after its Suspense fallback.
  useLayoutEffect(
    () => heading.current?.focus({ preventScroll: true }),
    [title],
  );
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow sr-only">{eyebrow}</p>}
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p>{description}</p>
      </div>
      <div className="page-actions">{action}</div>
    </header>
  );
}
export function FormField({
  label,
  description,
  error,
  children,
}: {
  label: string;
  description?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      {children}
      {description && <small>{description}</small>}
      {error && <ValidationMessage>{error}</ValidationMessage>}
    </div>
  );
}
export function ValidationMessage({ children }: { children: ReactNode }) {
  return (
    <p className="validation" role="alert">
      <AlertCircle size={14} />
      {children}
    </p>
  );
}
export function TextInput({
  label,
  error,
  description,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  description?: string;
}) {
  const id = useId();
  const inputId = props.id ?? `${id}-input`;
  return (
    <div className="field">
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        className={cx("input", props.className)}
        aria-invalid={!!error || undefined}
        aria-describedby={description || error ? `${id}-hint` : undefined}
      />
      {(description || error) && (
        <small
          id={`${id}-hint`}
          role={error ? "alert" : undefined}
          className={error ? "validation" : undefined}
        >
          {error || description}
        </small>
      )}
    </div>
  );
}
export function NumberInput(props: Parameters<typeof TextInput>[0]) {
  return <TextInput {...props} type="number" />;
}
export function CurrencyInput(props: Parameters<typeof TextInput>[0]) {
  return <TextInput {...props} inputMode="decimal" />;
}
export function SearchInput({
  label = "Search",
  ...props
}: Parameters<typeof TextInput>[0]) {
  return (
    <label className="search-input">
      <Search size={16} />
      <input
        {...props}
        aria-label={label}
        type="search"
        placeholder={props.placeholder || label}
      />
    </label>
  );
}
export function Select({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="select-field">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </label>
  );
}
export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="check-field">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <span>{label}</span>
    </label>
  );
}
export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: Parameters<typeof Checkbox>[0]) {
  return (
    <button
      type="button"
      className="switch-field"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="switch-track">
        <span />
      </span>
    </button>
  );
}
export function RadioGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="radio-group">
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
export function Textarea({
  label,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <textarea {...props} className="input" />
    </label>
  );
}
export function DateInput(props: Parameters<typeof TextInput>[0]) {
  return <TextInput {...props} type="date" />;
}
export function Combobox({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="input"
        list={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={id}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </label>
  );
}
export function Tabs({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map((o, index) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            let next: number;
            if (e.key === "ArrowRight") next = (index + 1) % options.length;
            else if (e.key === "ArrowLeft")
              next = (index + options.length - 1) % options.length;
            else if (e.key === "Home") next = 0;
            else if (e.key === "End") next = options.length - 1;
            else return;
            e.preventDefault();
            onChange(options[next]!.value);
            (
              e.currentTarget.parentElement?.children[next] as HTMLElement
            )?.focus();
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export const SegmentedControl = Tabs;
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="filter-bar">{children}</div>;
}
export function SplitView({ children }: { children: ReactNode }) {
  return <div className="split-view">{children}</div>;
}
export function DetailsPanel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <SurfacePanel className="details-panel">
      <SectionHeader title={title} action={action} />
      {children}
    </SurfacePanel>
  );
}
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  drawer = false,
  alert = false,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  drawer?: boolean;
  alert?: boolean;
}) {
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={onOpenChange}
      isDismissable={!alert}
      className={cx("modal-overlay", drawer && "drawer-overlay")}
    >
      <Modal className={cx("modal", drawer && "drawer")}>
        <AriaDialog role={alert ? "alertdialog" : "dialog"} className="dialog">
          {({ close }) => (
            <>
              <header className="dialog-heading">
                <Heading slot="title">{title}</Heading>
                <AriaButton
                  aria-label="Close dialog"
                  className="button icon-button"
                  onPress={close}
                >
                  <X size={18} />
                </AriaButton>
              </header>
              {description && (
                <p className="dialog-description">{description}</p>
              )}
              <div className="dialog-body">{children}</div>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
export function Drawer(props: Omit<Parameters<typeof Dialog>[0], "drawer">) {
  return <Dialog {...props} drawer />;
}
export function ConfirmationDialog({
  onConfirm,
  confirmLabel = "Confirm",
  ...props
}: Omit<Parameters<typeof Dialog>[0], "children"> & {
  onConfirm: () => void;
  confirmLabel?: string;
}) {
  return (
    <Dialog {...props} alert>
      <div className="dialog-actions">
        <Button onClick={() => props.onOpenChange(false)}>Cancel</Button>
        <Button
          variant="primary"
          onClick={() => {
            onConfirm();
            props.onOpenChange(false);
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
export const AlertDialog = ConfirmationDialog;
export function DropdownMenu({
  label,
  items,
}: {
  label: string;
  items: readonly {
    id: string;
    label: string;
    disabled?: boolean;
    onAction: () => void;
  }[];
}) {
  return (
    <MenuTrigger>
      <AriaButton className="button button-secondary">
        {label}
        <ChevronDown size={14} />
      </AriaButton>
      <AriaPopover className="popover">
        <AriaMenu
          aria-label={label}
          className="menu"
          onAction={(id) => items.find((i) => i.id === id)?.onAction()}
        >
          {items.map((i) => (
            <MenuItem
              id={i.id}
              key={i.id}
              isDisabled={!!i.disabled}
              className="menu-item"
            >
              {i.label}
            </MenuItem>
          ))}
        </AriaMenu>
      </AriaPopover>
    </MenuTrigger>
  );
}
export function Popover({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <DialogTrigger>
      <AriaButton className="button button-ghost">{label}</AriaButton>
      <AriaPopover className="popover">
        <AriaDialog className="popover-content" aria-label={label}>
          {children}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}
export function ContextMenu({
  children,
  items,
}: {
  children: ReactNode;
  items: Parameters<typeof DropdownMenu>[0]["items"];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="context-region"
      onContextMenu={(e) => {
        e.preventDefault();
        setOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
          e.preventDefault();
          setOpen(true);
        }
      }}
      tabIndex={0}
      aria-label="Context actions available with Shift F10"
    >
      {children}
      <Dialog open={open} onOpenChange={setOpen} title="Context actions">
        <AriaMenu
          autoFocus="first"
          className="menu"
          aria-label="Context actions"
          onAction={(id) => {
            items.find((item) => item.id === id)?.onAction();
            setOpen(false);
          }}
        >
          {items.map((i) => (
            <MenuItem
              id={i.id}
              key={i.id}
              isDisabled={!!i.disabled}
              className="menu-item"
            >
              {i.label}
            </MenuItem>
          ))}
        </AriaMenu>
      </Dialog>
    </div>
  );
}
export function Toast({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div role="status" className="toast">
      <Check size={17} />
      <span>{message}</span>
      <IconButton label="Dismiss notification" onClick={onClose}>
        <X size={15} />
      </IconButton>
    </div>
  );
}
export type Column<T> = {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | bigint;
  numeric?: boolean;
};
export function FinancialDataTable<T extends { id: string }>({
  label,
  rows,
  columns,
  onRow,
  loading = false,
  selectable = false,
}: {
  label: string;
  rows: readonly T[];
  columns: readonly Column<T>[];
  onRow?: (row: T) => void;
  loading?: boolean;
  selectable?: boolean;
}) {
  const [sort, setSort] = useState<{ key: string; direction: 1 | -1 } | null>(
    null,
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectedInView = rows.filter((row) => selected.has(row.id)).length;
  const sorted = [...rows];
  const column = columns.find((c) => c.key === sort?.key);
  if (column?.sortValue && sort)
    sorted.sort((a, b) => {
      const av = column.sortValue!(a),
        bv = column.sortValue!(b);
      return (av < bv ? -1 : av > bv ? 1 : 0) * sort.direction;
    });
  if (loading) return <LoadingState label={`Loading ${label}`} />;
  if (!rows.length)
    return (
      <EmptyState
        title="No matching records"
        description="Try another filter or search."
      />
    );
  return (
    <>
      <div
        className="table-scroll"
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        <table>
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {selectable && <th scope="col">Select</th>}
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={c.numeric ? "numeric" : undefined}
                  aria-sort={
                    sort?.key === c.key
                      ? sort.direction === 1
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  {c.sortValue ? (
                    <button
                      onClick={() =>
                        setSort({
                          key: c.key,
                          direction:
                            sort?.key === c.key && sort.direction === 1
                              ? -1
                              : 1,
                        })
                      }
                    >
                      {c.label}
                      {sort?.key === c.key ? (
                        sort.direction === 1 ? (
                          <ArrowUp size={12} />
                        ) : (
                          <ArrowDown size={12} />
                        )
                      ) : (
                        <ChevronDown size={12} />
                      )}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
              {onRow && (
                <th scope="col">
                  <span className="sr-only">Details</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={row.id}
                data-selected={selected.has(row.id) || undefined}
              >
                {selectable && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select record ${row.id}`}
                      checked={selected.has(row.id)}
                      onChange={(e) =>
                        setSelected((previous) => {
                          const next = new Set(previous);
                          if (e.target.checked) next.add(row.id);
                          else next.delete(row.id);
                          return next;
                        })
                      }
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className={c.numeric ? "numeric" : undefined}>
                    {c.render(row)}
                  </td>
                ))}
                {onRow && (
                  <td className="row-action">
                    <Button
                      variant="ghost"
                      aria-label={`Details for ${row.id}`}
                      onClick={() => onRow(row)}
                    >
                      Details ↗
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectable && selectedInView > 0 && (
        <p className="table-selection" role="status">
          {selectedInView} selected in this view
        </p>
      )}
    </>
  );
}
