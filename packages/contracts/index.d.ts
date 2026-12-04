export const API_PREFIX:'/api/v1';
export type ContentType='solution'|'tutorial'|'question'|'review'|'discovery'|'discussion';
export type ResourceKind='link'|'model'|'skill'|'tool'|'library';
export const contentTypes:Readonly<Record<ContentType,string>>;
export const resourceKinds:Readonly<Record<ResourceKind,string>>;
export type ReportReason='inaccurate'|'spam'|'off_topic'|'sensitive'|'other';
export const reportReasons:Readonly<Record<ReportReason,string>>;
export type MemberTab='bookmarks'|'followed-topics'|'followed-nodes'|'topics'|'replies'|'drafts'|'discoveries';
export const memberTabs:Readonly<Record<string,string>>;
export function queryPath(path:string,params?:Record<string,string|boolean|number|null|undefined>):string;
export interface ApiError{error:{code:string;message:string;requestId:string}}
export interface TaxonomyItem{id:string;slug:string;name:string;description:string;sort_order:number}
export interface Taxonomy{domains:TaxonomyItem[];nodes:TaxonomyItem[];tags:TaxonomyItem[];domain_nodes:{domain_id:string;node_id:string;sort_order:number}[];domain_tags:{domain_id:string;tag_id:string;sort_order:number}[]}
export interface Topic{id:string;title:string;body:string;content_type:ContentType;progress_note:string;version:number;author_id:string;author:string;avatar_url:string|null;domain_id:string;node_id:string;created_at:number;published_at:number;updated_at:number;last_activity_at:number;reply_count:number;resource_count:number;helpful_count:number;resources?:Resource[]}
export interface Resource{id:string;name:string;summary:string;usage:string;requirements:string;kind:ResourceKind;created_at:number;published_at:number;updated_at:number;created_by:string|null;author:string|null;avatar_url:string|null;domain_id:string|null;node_id:string|null;node_ids:string[];domain_ids:string[];tags:{domain_id:string;tag_id:string;name:string}[];stars:number|null;stars_observed_at:number|null;stars_source_url:string|null;code_license:string|null;weights_license:string|null;discussion_reference_count:number;comment_count:number;bookmark_count:number;helpful_count:number}
export interface DiscussionEntry{id:string;body:string;author_id:string;author:string;avatar_url:string|null;created_at:number;helpful_count:number;quote_reply_id?:string|null;quote_comment_id?:string|null;referenced_topic_id?:string|null}
export interface ResourceSource{provider:'github'|'huggingface';canonical_url:string;is_primary?:number;metadata_updated_at:number|null;stars:number|null;stars_observed_at:number|null;metadata:Record<string,unknown>}
export interface TopicDetail extends Topic{replies:DiscussionEntry[];resources:Resource[];nextPage:number|null}
export interface ResourceDetail extends Resource{overview_markdown:string;star_history:{observed_at:number;stars:number}[];github_readme:{introduction:string;use_cases:string[];checked_at:number}|null;comments:DiscussionEntry[];sources:ResourceSource[];nextPage:number|null}
export interface TopicInput{title:string;body:string;domainId:string;nodeId:string;contentType:ContentType;resourceIds?:string[];progressNote?:string;draftId?:string}
export interface ResourceInput{url:string;name:string;summary:string;usage:string;requirements:string;kind:ResourceKind;domainId:string;nodeId:string;extraNodeIds?:string[];tags?:string[];draftId?:string}
export interface EditTopicInput extends Partial<TopicInput>{expectedVersion:number}
export interface DiscussionInput{body:string;quoteId?:string;referencedTopicId?:string}
export interface TopicList{items:Topic[];nextCursor:string|null}
export interface ResourceList{items:Resource[];nextPage:number|null}
export interface Draft{id:string;kind:'topic'|'resource';title:string;body:string;domain_id:string|null;node_id:string|null;payload_json:string;updated_at:number}
