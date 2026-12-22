package vn.vincons.socong;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.os.Bundle;
import android.os.Build;
import android.os.SystemClock;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.*;
import java.util.*;

public class MainActivity extends Activity {
    private static final String ROOT="https://appassets.androidplatform.net/";
    private WebView web;
    private AlertDialog exitPrompt;
    private ValueCallback<Uri[]> picker;
    private volatile File pending;
    private void message(String text){
        runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_LONG).show());
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        web.setBackgroundColor(0xff171a1e);
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(uri.toString().startsWith(ROOT)){
                    String path=uri.getPath().substring(1);
                    if(path.matches("[a-zA-Z0-9_./-]+")&&!path.contains("..")){
                        boolean font=path.endsWith(".woff2"),photo=path.endsWith(".webp");
                        String type=font?"font/woff2":photo?"image/webp":path.endsWith(".bin")?"application/octet-stream":path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":"text/html";
                        try{return new WebResourceResponse(type,font||photo?null:"UTF-8",getAssets().open(path));}
                        catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,null);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(Arrays.asList(params.getAcceptTypes()).contains("image/*")?"image/*":"*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,1);}
                catch(Exception ex){picker=null;cb.onReceiveValue(null);message("Không mở được trình chọn tệp.");}
                return true;
            }
        });
        web.addJavascriptInterface(new Exporter(),"VinconsFiles");
        web.loadUrl(ROOT+"index.html");
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
        }
    }
    private volatile Uri reportFolder;
    private void folderResult(Uri folder){
        reportFolder=folder;
        web.evaluateJavascript("window.reportFolderChosen("+(folder!=null)+")",null);
    }
    public class Exporter {
        @JavascriptInterface public void reloadApp(){
            // Load the bundled app through the same trusted entry point as startup.
            runOnUiThread(()->web.loadUrl(ROOT+"index.html"));
        }

        @JavascriptInterface public void dialNumber(String number){
            if(number==null||!number.matches("[+]?\\d{2,20}"))return;
            runOnUiThread(()->{
                Intent dial=new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null));
                try{startActivity(dial);}
                catch(android.content.ActivityNotFoundException e){message("Không tìm thấy ứng dụng Điện thoại.");}
            });
        }

        @JavascriptInterface public boolean copyStaffText(String text){
            if(text==null||text.isEmpty())return false;
            try{
                android.content.ClipData clip=android.content.ClipData.newPlainText("VINCONS",text);
                android.os.PersistableBundle flags=new android.os.PersistableBundle();
                flags.putBoolean("android.content.extra.IS_SENSITIVE",true);
                clip.getDescription().setExtras(flags);
                getSystemService(android.content.ClipboardManager.class).setPrimaryClip(clip);
                return true;
            }catch(RuntimeException e){return false;}
        }
        @JavascriptInterface public boolean chooseReportFolder(){
            runOnUiThread(()->{
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE),3);}
                catch(Exception e){folderResult(null);}
            });
            return true;
        }
        @JavascriptInterface public void endReports(){reportFolder=null;}
        @JavascriptInterface public synchronized boolean writeReport(String name,long size){
            final Uri tree=reportFolder;
            if(tree==null||draft==null||draft.length()!=size||
                !name.matches("(Bang-cong|Tang-ca)-[0-9-]+[.]png"))return false;
            File temp=draft;
            draft=null;
            new Thread(()->{
                Uri dest=null;
                boolean saved=false;
                try{
                    Uri parent=DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));
                    dest=DocumentsContract.createDocument(getContentResolver(),parent,"image/png",name);
                    if(dest==null)throw new IOException();
                    try(InputStream in=new FileInputStream(temp);OutputStream out=getContentResolver().openOutputStream(dest,"w")){
                        byte[] buf=new byte[32768];
                        int n;
                        while((n=in.read(buf))!=-1)out.write(buf,0,n);
                    }
                    saved=true;
                }catch(Exception e){
                    if(dest!=null)try{DocumentsContract.deleteDocument(getContentResolver(),dest);}catch(Exception ignored){}
                }finally{
                    temp.delete();
                    final boolean success=saved;
                    runOnUiThread(()->web.evaluateJavascript("window.reportWritten("+success+")",null));
                }
            }).start();
            return true;
        }

        private File draft;
        @JavascriptInterface public synchronized boolean begin(){
            if(pending!=null||draft!=null)return false;
            try{
                draft=File.createTempFile("save",".tmp",getCacheDir());
                return true;
            }catch(IOException e){return false;}
        }
        @JavascriptInterface public synchronized void cancel(){
            if(draft!=null)draft.delete();
            draft=null;
        }
        @JavascriptInterface public synchronized boolean append(String encoded){
            if(draft==null)return false;
            try(FileOutputStream out=new FileOutputStream(draft,true)){
                out.write(Base64.decode(encoded,Base64.DEFAULT));
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public synchronized boolean finish(String name,long size){
            if(draft==null||draft.length()!=size||!name.matches("[A-Za-z0-9_-]+[.](zip|xlsx|json|jpg|png|webp|gif|heic|heif|avif|bmp|tif|dng)"))return false;
            String extension=name.substring(name.lastIndexOf('.')+1);
            String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
            if(extension.equals("xlsx"))mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            if(extension.equals("json"))mime="application/json";
            if(mime==null)mime="application/octet-stream";
            Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_TITLE,name);
            pending=draft;
            draft=null;
            runOnUiThread(()->{
                try{startActivityForResult(intent,2);}
                catch(Exception e){pending.delete();pending=null;message("Không mở được nơi lưu tệp.");}
            });
            return true;
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        boolean ok=result==RESULT_OK&&data!=null;
        if(code==3){folderResult(ok?data.getData():null);return;}
        if(code==1&&picker!=null){
            List<Uri> files=new ArrayList<>();
            if(ok&&data.getClipData()!=null){
                for(int i=0;i<data.getClipData().getItemCount();i++)files.add(data.getClipData().getItemAt(i).getUri());
            }else if(ok&&data.getData()!=null)files.add(data.getData());
            picker.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
            picker=null;
        }else if(code==2&&pending!=null){
            File temp=pending;
            pending=null;
            if(!ok||data.getData()==null){temp.delete();return;}
            new Thread(()->{
                try{
                    try(InputStream in=new FileInputStream(temp);OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
                        byte[] buf=new byte[32768];
                        int n;
                        while((n=in.read(buf))!=-1)out.write(buf,0,n);
                    }
                    message("Đã lưu tệp.");
                }catch(Exception e){message("Không lưu được tệp. Hãy chọn nơi lưu khác.");}
                finally{temp.delete();}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        handleBack();
    }
    private void handleBack(){
        long pressedAt=SystemClock.uptimeMillis();
        web.evaluateJavascript("window.VinconsBack?.press("+pressedAt+")",result->{
            if(!"\"exit\"".equals(result)||isFinishing()||isDestroyed()||exitPrompt!=null)return;
            exitPrompt=new AlertDialog.Builder(this)
                .setTitle("Thoát VINCONS?")
                .setMessage("Fen có muốn thoát ứng dụng không?")
                .setNegativeButton("Ở lại",null)
                .setPositiveButton("Thoát",(dialog,which)->finish())
                .create();
            exitPrompt.setOnDismissListener(dialog->exitPrompt=null);
            exitPrompt.show();
        });
    }
}
