import { VueDemoBackButton } from './VueDemoBackButton';
import { compile, type CompilerOptions } from '@vue/compiler-dom';
import * as Vue from 'vue';
import { registerRuntimeCompiler, type Component, type RenderFunction } from 'vue';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@plexui/vue/components/Accordion';
import { Alert } from '@plexui/vue/components/Alert';
import { Attachment, AttachmentGroup } from '@plexui/vue/components/Attachment';
import { Avatar, AvatarGroup } from '@plexui/vue/components/Avatar';
import { Badge } from '@plexui/vue/components/Badge';
import { Breadcrumb, BreadcrumbItem } from '@plexui/vue/components/Breadcrumb';
import { Button, ButtonLink, CopyButton, NavigationButton } from '@plexui/vue/components/Button';
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '@plexui/vue/components/ButtonGroup';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@plexui/vue/components/Card';
import { Checkbox } from '@plexui/vue/components/Checkbox';
import {
  CodeBlock,
  CodeBlockBase,
  CodeBlockBaseCode,
  CodeBlockBaseCopyButton,
  CollapsibleCodeBlock,
} from '@plexui/vue/components/CodeBlock';
import { ColorPicker, ColorWell } from '@plexui/vue/components/ColorPicker';
import { CommentPin, CommentPinLeader } from '@plexui/vue/components/CommentPin';
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@plexui/vue/components/ContextMenu';
import { DataTable, DataTableColumnHeader, DataTablePagination } from '@plexui/vue/components/DataTable';
import { DateInput } from '@plexui/vue/components/DateInput';
import { DatePicker } from '@plexui/vue/components/DatePicker';
import { DateRangePicker } from '@plexui/vue/components/DateRangePicker';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogHeaderAction,
  DialogSteps,
  DialogTitle,
  DialogTrigger,
} from '@plexui/vue/components/Dialog';
import { EmojiPicker } from '@plexui/vue/components/EmojiPicker';
import {
  EmptyMessage,
  EmptyMessageActionRow,
  EmptyMessageDescription,
  EmptyMessageIcon,
  EmptyMessageTitle,
} from '@plexui/vue/components/EmptyMessage';
import { Field } from '@plexui/vue/components/Field';
import { FieldError } from '@plexui/vue/components/FieldError';
import { FieldGroup } from '@plexui/vue/components/FieldGroup';
import { FileCard, FileCardGroup, FileUpload } from '@plexui/vue/components/FileUpload';
import { FloatingLabelInput } from '@plexui/vue/components/FloatingLabelInput';
import { FloatingLabelSelect } from '@plexui/vue/components/FloatingLabelSelect';
import { CircularProgress, LoadingDots, LoadingIndicator } from '@plexui/vue/components/Indicator';
import { Image } from '@plexui/vue/components/Image';
import { IndexBar } from '@plexui/vue/components/IndexBar';
import { Input, InputAdornmentButton } from '@plexui/vue/components/Input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from '@plexui/vue/components/InputGroup';
import { Kbd, KbdGroup, KbdModifier } from '@plexui/vue/components/Kbd';
import { ImageViewer } from '@plexui/vue/components/ImageViewer';
import { Label } from '@plexui/vue/components/Label';
import { Markdown } from '@plexui/vue/components/Markdown';
import { MarkdownEditor } from '@plexui/vue/components/MarkdownEditor';
import { MentionList } from '@plexui/vue/components/MentionList';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuHeader,
  MenuHeaderAction,
  MenuItem,
  MenuItemAction,
  MenuItemActions,
  MenuLabel,
  MenuLink,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '@plexui/vue/components/Menu';
import { OTPInput } from '@plexui/vue/components/OTPInput';
import { NavigationRow } from '@plexui/vue/components/NavigationRow';
import { PlexUIProvider } from '@plexui/vue/components/PlexUIProvider';
import {
  Page,
  PageActions,
  PageBar,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageLeading,
  PageSubtitle,
  PageTitle,
} from '@plexui/vue/components/Page';
import { PageControl } from '@plexui/vue/components/PageControl';
import { Popover, PopoverContent, PopoverTrigger } from '@plexui/vue/components/Popover';
import { Progress } from '@plexui/vue/components/Progress';
import { ReactionChip, ReactionChipAdd, ReactionChipGroup } from '@plexui/vue/components/ReactionChip';
import {
  ProgressSteps,
  ProgressStepsDescription,
  ProgressStepsStep,
  ProgressStepsTitle,
} from '@plexui/vue/components/ProgressSteps';
import { RadioGroup, RadioGroupItem } from '@plexui/vue/components/RadioGroup';
import { RollingNumber } from '@plexui/vue/components/RollingNumber';
import { SegmentedControl, SegmentedControlOption, SegmentedControlTab } from '@plexui/vue/components/SegmentedControl';
import { Select } from '@plexui/vue/components/Select';
import { SelectControl, DropdownIcon } from '@plexui/vue/components/SelectControl';
import { Separator } from '@plexui/vue/components/Separator';
import { ShimmerableText, ShimmerText } from '@plexui/vue/components/ShimmerText';
import {
  Sidebar,
  SidebarCard,
  SidebarCardContent,
  SidebarCardFooter,
  SidebarCardHeader,
  SidebarCardTitle,
  SidebarCardTitleLink,
  SidebarContent,
  SidebarFooter,
  SidebarFooterLinks,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarLayout,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuButtonIcon,
  SidebarMenuButtonLabel,
  SidebarMenuChevron,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarMobile,
  SidebarMobileFooter,
  SidebarMobileHeader,
  SidebarMobileMenuButton,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from '@plexui/vue/components/Sidebar';
import { Skeleton } from '@plexui/vue/components/Skeleton';
import { Slider } from '@plexui/vue/components/Slider';
import { Sortable, SortableHandle, SortableTarget } from '@plexui/vue/components/Sortable';
import { StatsCard } from '@plexui/vue/components/StatsCard';
import { Stepper } from '@plexui/vue/components/Stepper';
import { SwipeActions } from '@plexui/vue/components/SwipeActions';
import { Switch } from '@plexui/vue/components/Switch';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@plexui/vue/components/Table';
import { TabBar, TabBarItem } from '@plexui/vue/components/TabBar';
import { Tabs, TabsOption, TabsTab } from '@plexui/vue/components/Tabs';
import { TagInput } from '@plexui/vue/components/TagInput';
import { Textarea } from '@plexui/vue/components/Textarea';
import { TextLink } from '@plexui/vue/components/TextLink';
import { UnreadDot } from '@plexui/vue/components/UnreadDot';
import { Tip, TipPopover } from '@plexui/vue/components/Tip';
import { PhoneLayout } from '@plexui/vue/components/PhoneLayout';
import { Toaster } from '@plexui/vue/components/Toast';
import { ToggleGroup, ToggleGroupItem } from '@plexui/vue/components/ToggleGroup';
import {
  CopyTooltip,
  Tooltip,
  TooltipContent,
  TooltipRoot,
  TooltipTrigger,
  TooltipTriggerDecorator,
} from '@plexui/vue/components/Tooltip';
import { Toolbar, ToolbarContent, ToolbarGroup, ToolbarLeading, ToolbarRow, ToolbarTitle, ToolbarTrailing } from '@plexui/vue/components/Toolbar';
import {
  Animate,
  AnimateLayout,
  AnimateLayoutGroup,
  PlexTransitionGroup,
  SlotTransitionGroup,
} from '@plexui/vue/components/Transition';
import * as Icons from '@plexui/vue/components/Icon';

// The `vue` package resolves to the runtime-only build, so preview templates
// are compiled here, the way Vue's full build does it. The code a page shows
// is the template that runs.
type CompiledRender = RenderFunction & { _rc?: boolean };

const renderCache = new Map<string, CompiledRender>();

function compileToFunction(template: string | HTMLElement, options?: CompilerOptions): CompiledRender {
  const source = typeof template === 'string' ? template : template.innerHTML;
  const cached = renderCache.get(source);
  if (cached) return cached;

  const { code } = compile(source, {
    hoistStatic: true,
    ...options,
    onError: (error) => console.error(`[VuePreview] ${error.message}`),
  });
  // Same as Vue's full build: the compiled code reads helpers off `Vue`
  const render: CompiledRender = new Function('Vue', code)(Vue);
  render._rc = true;
  renderCache.set(source, render);
  return render;
}

registerRuntimeCompiler(compileToFunction as Parameters<typeof registerRuntimeCompiler>[0]);

const components: Record<string, Component> = {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Attachment,
  AttachmentGroup,
  Animate,
  AnimateLayout,
  AnimateLayoutGroup,
  Avatar,
  AvatarGroup,
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
  ButtonLink,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  CircularProgress,
  CodeBlock,
  CodeBlockBase,
  CodeBlockBaseCode,
  CodeBlockBaseCopyButton,
  CollapsibleCodeBlock,
  ColorPicker,
  ColorWell,
  CommentPin,
  CommentPinLeader,
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
  CopyButton,
  CopyTooltip,
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DateInput,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogHeaderAction,
  DialogSteps,
  DialogTitle,
  DialogTrigger,
  EmojiPicker,
  EmptyMessage,
  EmptyMessageActionRow,
  EmptyMessageDescription,
  EmptyMessageIcon,
  EmptyMessageTitle,
  Field,
  FieldError,
  FieldGroup,
  FileCard,
  FileCardGroup,
  FileUpload,
  FloatingLabelInput,
  FloatingLabelSelect,
  Image,
  IndexBar,
  Input,
  InputAdornmentButton,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
  ImageViewer,
  Kbd,
  KbdGroup,
  KbdModifier,
  Label,
  LoadingDots,
  LoadingIndicator,
  Markdown,
  MarkdownEditor,
  MentionList,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuHeader,
  MenuHeaderAction,
  MenuItem,
  MenuItemAction,
  MenuItemActions,
  MenuLabel,
  MenuLink,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
  NavigationButton,
  NavigationRow,
  OTPInput,
  // <TransitionGroup> always compiles to Vue's built-in, so templates use the alias
  PlexTransitionGroup,
  PlexUIProvider,
  Page,
  PageActions,
  PageBar,
  PageContent,
  PageDescription,
  PageFooter,
  PageHeader,
  PageHeading,
  PageLeading,
  PageSubtitle,
  PageTitle,
  PageControl,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  ProgressSteps,
  ProgressStepsDescription,
  ProgressStepsStep,
  ProgressStepsTitle,
  RadioGroup,
  RadioGroupItem,
  ReactionChip,
  ReactionChipAdd,
  ReactionChipGroup,
  RollingNumber,
  SegmentedControl,
  SegmentedControlOption,
  SegmentedControlTab,
  Select,
  SelectControl,
  DropdownIcon,
  Separator,
  ShimmerableText,
  ShimmerText,
  Sidebar,
  SidebarCard,
  SidebarCardContent,
  SidebarCardFooter,
  SidebarCardHeader,
  SidebarCardTitle,
  SidebarCardTitleLink,
  SidebarContent,
  SidebarFooter,
  SidebarFooterLinks,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarLayout,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuButtonIcon,
  SidebarMenuButtonLabel,
  SidebarMenuChevron,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarMobile,
  SidebarMobileFooter,
  SidebarMobileHeader,
  SidebarMobileMenuButton,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  Skeleton,
  Slider,
  SlotTransitionGroup,
  Sortable,
  SortableHandle,
  SortableTarget,
  StatsCard,
  Stepper,
  SwipeActions,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  TabBar,
  TabBarItem,
  Tabs,
  TabsOption,
  TabsTab,
  TagInput,
  Textarea,
  TextLink,
  PhoneLayout,
  Tip,
  TipPopover,
  Toaster,
  ToggleGroup,
  ToggleGroupItem,
  Toolbar,
  ToolbarContent,
  ToolbarGroup,
  ToolbarLeading,
  ToolbarRow,
  ToolbarTitle,
  ToolbarTrailing,
  Tooltip,
  TooltipContent,
  TooltipRoot,
  TooltipTrigger,
  TooltipTriggerDecorator,
  UnreadDot,
};

// Icons whose names clash with a component (Card, Menu, Sidebar, ...) are
// also registered as `<Name>Icon`; the component keeps the bare name.
const icons: Record<string, Component> = {};
for (const [name, icon] of Object.entries(Icons as Record<string, Component>)) {
  icons[name in components ? `${name}Icon` : name] = icon;
}

/** Everything a preview template can use without importing it. */
export const vueComponents: Record<string, Component> = { ...icons, ...components, DemoBackButton: VueDemoBackButton };
