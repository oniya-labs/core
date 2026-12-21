export interface OniyaVueComponents {
  OnButton: any;
  OnCard: any;
  OnBadge: any;
  OnAlert: any;
  OnStat: any;
  OnIcon: any;
  OnField: any;
  OnInputGroup: any;
  OnBanner: any;
  OnPagination: any;
  OnDrawer: any;
  OnTimeline: any;
  OnDiffView: any;
  OnTooltip: any;
  OnEmpty: any;
  OnProgress: any;
  OnSkeleton: any;
  OnMarkdown: any;
}

export function createOniyaVue(h: (...args: any[]) => any): OniyaVueComponents;
