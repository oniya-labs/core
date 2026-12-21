export interface OniyaVueComponents {
  OnButton: any;
  OnCard: any;
  OnBadge: any;
  OnAlert: any;
  OnStat: any;
  OnIcon: any;
  OnMarkdown: any;
}

export function createOniyaVue(h: (...args: any[]) => any): OniyaVueComponents;
